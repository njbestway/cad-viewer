import { AcApDocManager } from '@mlightcad/cad-simple-viewer'
import {
  AcDbBlockTableRecord,
  AcDbCurve,
  AcDbDatabase,
  AcDbEntity,
  AcDbObjectId,
  AcDbPoint,
  AcDbRay,
  AcDbXline,
  AcGeMatrix3d,
  AcGePoint3d,
  type AcGePoint3dLike
} from '@mlightcad/data-model'

/** Length tolerance shared by the modify-command geometry helpers. */
const EPS = 1e-9
/** Point coincidence tolerance when matching split pieces to break points. */
const POINT_EPS = 1e-6

/**
 * Whether the entity is a finite curve the modify commands can operate on.
 * Rays and construction lines are infinite and excluded (AutoCAD parity).
 */
export function isModifiableCurve(entity: AcDbEntity): entity is AcDbCurve {
  return (
    entity instanceof AcDbCurve &&
    !(entity instanceof AcDbRay) &&
    !(entity instanceof AcDbXline)
  )
}

/** Whether the entity sits on a locked layer (modify must be refused). */
export function isOnLockedLayer(db: AcDbDatabase, entity: AcDbEntity): boolean {
  return db.tables.layerTable.getAt(entity.layer)?.isLocked === true
}

/**
 * Curve length from start to end, or `undefined` for unbounded/unmeasurable
 * curves (same idiom as the shared trim/extend helpers).
 */
export function curveLength(curve: AcDbCurve): number | undefined {
  const end = curve.getDistAtParam(curve.endParam)
  const start = curve.getDistAtParam(curve.startParam)
  if (end == null || start == null) return undefined
  const length = end - start
  return Number.isFinite(length) ? length : undefined
}

/** Endpoint of a curve at its start/end parameter (generic across types). */
function endPointAt(curve: AcDbCurve, atStart: boolean): AcGePoint3d | undefined {
  return curve.getPointAtParam(atStart ? curve.startParam : curve.endParam)
}

/**
 * BREAK geometry: split the curve at the two picked points and return the
 * pieces that survive, i.e. every piece except the one spanning the gap
 * between the points. Works for open and closed curves alike:
 * - open curve: the interior piece between the parameters is dropped;
 * - closed curve: the piece running from the first parameter to the second
 *   (possibly wrapping the seam) is dropped, the remainder stays one piece.
 *
 * The returned pieces are NEW entities carrying the source common properties
 * (layer, color, linetype, ...) and are not database resident yet. Returns
 * `undefined` when the break is degenerate (points outside the curve domain,
 * coincident points, or a zero-length gap).
 */
export function breakCurve(
  curve: AcDbCurve,
  firstPoint: AcGePoint3dLike,
  secondPoint: AcGePoint3dLike
): AcDbCurve[] | undefined {
  const p1 = curve.getParamAtPoint(firstPoint)
  const p2 = curve.getParamAtPoint(secondPoint)
  if (p1 == null || p2 == null) return undefined
  const pa = curve.getPointAtParam(p1)
  const pb = curve.getPointAtParam(p2)
  if (!pa || !pb) return undefined

  const pieces = curve
    .getSplitCurves([p1, p2])
    .filter(piece => (curveLength(piece) ?? 0) > EPS)
  // The gap piece starts at one break point and ends at the other; closed
  // curves may wrap the seam, which reverses the start/end ordering.
  const gapIndex = pieces.findIndex(piece => {
    const s = endPointAt(piece, true)
    const e = endPointAt(piece, false)
    if (!s || !e) return false
    return (
      (s.distanceTo(pa) < POINT_EPS && e.distanceTo(pb) < POINT_EPS) ||
      (s.distanceTo(pb) < POINT_EPS && e.distanceTo(pa) < POINT_EPS)
    )
  })
  if (gapIndex < 0) return undefined
  return pieces.filter((_, index) => index !== gapIndex)
}

/**
 * LENGTHEN geometry: return the single replacement piece whose length is
 * `targetLength`, keeping the end opposite to `extendStart` fixed.
 * - shrinking: split at the target distance measured from the fixed end;
 * - extending: push the moving end outward along its tangent via
 *   `extendToPoint`, then split back at the exact target distance.
 *
 * Closed curves are not supported (AutoCAD parity). Returns `undefined` for
 * invalid targets, no-ops, or curves whose extension is unsupported.
 * The source curve is never mutated: extension works on a detached clone so
 * a failed lengthen leaves the database entity untouched.
 */
export function lengthenCurve(
  curve: AcDbCurve,
  targetLength: number,
  extendStart: boolean
): AcDbCurve[] | undefined {
  if (curve.closed) return undefined
  const len = curveLength(curve)
  if (len == null || !(len > EPS) || !(targetLength > EPS)) return undefined
  if (Math.abs(targetLength - len) <= EPS * Math.max(1, len)) return undefined

  if (targetLength < len) {
    const dist = extendStart ? len - targetLength : targetLength
    return splitKeepSide(curve, dist, extendStart)
  }

  // Extend: extrapolate the moving end along its local tangent far enough to
  // cover the requested extra length, then trim back to the exact target.
  const extra = targetLength - len
  const step = Math.min(len * 0.01, 1)
  const tip = curve.getPointAtDist(extendStart ? 0 : len)
  const near = curve.getPointAtDist(extendStart ? step : len - step)
  if (!tip || !near) return undefined
  const dir = new AcGePoint3d(tip.x - near.x, tip.y - near.y, tip.z - near.z)
  if (dir.length() < EPS) return undefined
  dir.normalize()
  const far = new AcGePoint3d(
    tip.x + dir.x * extra * 2,
    tip.y + dir.y * extra * 2,
    tip.z + dir.z * extra * 2
  )
  const working = curve.clone()
  if (!working.extendToPoint(extendStart, far)) return undefined
  const newLen = curveLength(working)
  if (newLen == null || newLen < targetLength - EPS) return undefined
  const dist = extendStart ? newLen - targetLength : targetLength
  return splitKeepSide(working, dist, extendStart)
}

/**
 * Split at `dist` (measured from the curve start) and keep the piece on the
 * requested side: the first piece when keeping the start end, the last piece
 * when keeping the end end.
 */
function splitKeepSide(
  curve: AcDbCurve,
  dist: number,
  keepEnd: boolean
): AcDbCurve[] | undefined {
  const param = curve.getParamAtDist(dist)
  if (param == null) return undefined
  const pieces = curve
    .getSplitCurves([param])
    .filter(piece => (curveLength(piece) ?? 0) > EPS)
  if (pieces.length === 0) return undefined
  return [keepEnd ? pieces[pieces.length - 1] : pieces[0]]
}

/**
 * DIVIDE geometry: `segments - 1` interior points splitting the curve into
 * `segments` equal-length parts. Endpoints are never included.
 */
export function divisionPoints(
  curve: AcDbCurve,
  segments: number
): AcGePoint3d[] {
  const len = curveLength(curve)
  if (len == null || !(len > EPS) || segments < 2) return []
  const points: AcGePoint3d[] = []
  for (let i = 1; i < segments; i++) {
    const point = curve.getPointAtDist((len * i) / segments)
    if (point) points.push(point)
  }
  return points
}

/**
 * MEASURE geometry: points at `distance`, `2 * distance`, ... strictly before
 * the curve end. The trailing remainder shorter than `distance` gets no point.
 * Callers must cap the point count before invoking (see MEASURE command).
 */
export function measurePoints(
  curve: AcDbCurve,
  distance: number
): AcGePoint3d[] {
  const len = curveLength(curve)
  if (len == null || !(len > EPS) || !(distance > EPS)) return []
  const points: AcGePoint3d[] = []
  for (let s = distance; s < len - EPS; s += distance) {
    const point = curve.getPointAtDist(s)
    if (point) points.push(point)
  }
  return points
}

/**
 * ALIGN geometry: similarity transform mapping source point pair onto
 * destination point pair: translate src1 to the origin, rotate by the angle
 * between the pair vectors, optionally scale by the length ratio, translate
 * to dst1. With a single pair (src2 === dst2 fallback handled by caller) the
 * rotation is zero and only translation (plus optional scale) applies.
 * Returns `undefined` when the source pair is degenerate.
 */
export function alignmentMatrix(
  src1: AcGePoint3dLike,
  src2: AcGePoint3dLike,
  dst1: AcGePoint3dLike,
  dst2: AcGePoint3dLike,
  scale: boolean
): AcGeMatrix3d | undefined {
  const sx = src2.x - src1.x
  const sy = src2.y - src1.y
  const srcLen = Math.hypot(sx, sy)
  if (srcLen < EPS) return undefined
  const dx = dst2.x - dst1.x
  const dy = dst2.y - dst1.y
  const k = scale ? Math.hypot(dx, dy) / srcLen : 1
  const angle = Math.atan2(dy, dx) - Math.atan2(sy, sx)
  const toOrigin = new AcGeMatrix3d().makeTranslation(
    -src1.x,
    -src1.y,
    -(src1.z ?? 0)
  )
  const rotate = new AcGeMatrix3d().makeRotationZ(angle)
  const scaleM = new AcGeMatrix3d().makeScale(k, k, k)
  const toDest = new AcGeMatrix3d().makeTranslation(
    dst1.x,
    dst1.y,
    dst1.z ?? 0
  )
  return toDest.multiply(scaleM).multiply(rotate).multiply(toOrigin)
}

/**
 * Replace one database entity with freshly built pieces (BREAK / LENGTHEN):
 * append the pieces to the owner space, erase the original through the entity
 * service (associativity unlink included), and register the pieces with the
 * view so they render during the running command. Inside the command
 * transaction all of this collapses into ONE undo step.
 * Returns the appended pieces (empty when the owner space is unresolved).
 */
export function replaceEntity(
  db: AcDbDatabase,
  oldId: AcDbObjectId,
  pieces: AcDbEntity[]
): AcDbEntity[] {
  if (pieces.length === 0) return []
  const old = db.tables.blockTable.getEntityById(oldId)
  if (!old) return []
  // BlockTableRecord is not an AcDbEntity, so getEntityById cannot resolve
  // the owner space; go through the database object lookup instead.
  const space = db.getObjectById(old.ownerId)
  if (!(space instanceof AcDbBlockTableRecord)) return []
  const added: AcDbEntity[] = []
  for (const piece of pieces) {
    space.appendEntity(piece)
    added.push(piece)
  }
  if (added.length === 0) return []
  AcApDocManager.instance.curDocument.entityService.eraseEntities([oldId])
  const view = AcApDocManager.instance.curView
  for (const entity of added) view.addEntity(entity)
  return added
}

/**
 * DIVIDE / MEASURE commit: append POINT entities at the given positions to
 * the current space and register them with the view. Returns the number of
 * points actually appended.
 */
export function placePoints(
  db: AcDbDatabase,
  points: AcGePoint3dLike[]
): number {
  const space = db.getObjectById(db.currentSpaceId)
  if (!(space instanceof AcDbBlockTableRecord)) return 0
  const view = AcApDocManager.instance.curView
  let count = 0
  for (const p of points) {
    const point = new AcDbPoint()
    point.position = new AcGePoint3d(p.x, p.y, p.z ?? 0)
    space.appendEntity(point)
    view.addEntity(point)
    count++
  }
  return count
}