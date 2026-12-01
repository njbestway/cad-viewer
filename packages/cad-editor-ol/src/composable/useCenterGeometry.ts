import { type AcApContext, acapRunDatabaseEdit } from '@mlightcad/cad-simple-viewer'
import {
  AcDbArc,
  AcDbCircle,
  type AcDbDatabase,
  type AcDbEntity,
  AcDbLine} from '@mlightcad/data-model'

type MlView = AcApContext['view']

interface Point2d {
  x: number
  y: number
}

/** Circle/arc center + radius, or `undefined` for other entity types. */
function centerOf(entity: AcDbEntity): { center: Point2d; radius: number } | undefined {
  if (entity instanceof AcDbCircle || entity instanceof AcDbArc) {
    return {
      center: { x: entity.center.x, y: entity.center.y },
      radius: entity.radius
    }
  }
  return undefined
}

/**
 * Publishes freshly appended entities to the scene immediately: during a
 * command the undo transaction stays open, so `entityAppended` scene
 * notifications are deferred until commit (same wiring as HATCH/SKETCH).
 */
function publish(view: MlView, entities: AcDbEntity[]) {
  if (entities.length > 0) view.addEntity(entities)
}

/**
 * CENTERMARK — appends a cross mark (two center lines) at the center of each
 * circle/arc. Arm length scales with the radius. Returns marks created.
 */
export function addCenterMarks(
  db: AcDbDatabase,
  view: MlView,
  sources: AcDbEntity[]
): number {
  let count = 0
  acapRunDatabaseEdit(db, 'CENTERMARK', () => {
    const created: AcDbEntity[] = []
    for (const source of sources) {
      const info = centerOf(source)
      if (!info) continue
      const { center, radius } = info
      const arm = Math.max(radius * 0.25, 1e-6)
      const horizontal = new AcDbLine(
        { x: center.x - arm, y: center.y, z: 0 },
        { x: center.x + arm, y: center.y, z: 0 }
      )
      const vertical = new AcDbLine(
        { x: center.x, y: center.y - arm, z: 0 },
        { x: center.x, y: center.y + arm, z: 0 }
      )
      db.tables.blockTable.modelSpace.appendEntity(horizontal)
      db.tables.blockTable.modelSpace.appendEntity(vertical)
      created.push(horizontal, vertical)
      count++
    }
    publish(view, created)
  })
  return count
}

function lineEndpoints(
  entity: AcDbEntity
): { start: Point2d; end: Point2d } | undefined {
  if (entity instanceof AcDbLine) {
    return {
      start: { x: entity.startPoint.x, y: entity.startPoint.y },
      end: { x: entity.endPoint.x, y: entity.endPoint.y }
    }
  }
  return undefined
}

function appendLine(db: AcDbDatabase, view: MlView, start: Point2d, end: Point2d) {
  const created: AcDbEntity[] = []
  const line = new AcDbLine(
    { x: start.x, y: start.y, z: 0 },
    { x: end.x, y: end.y, z: 0 }
  )
  db.tables.blockTable.modelSpace.appendEntity(line)
  created.push(line)
  publish(view, created)
}

/**
 * CENTERLINE — appends one center line between two circles/arcs (through
 * their centers, extended past both) or two parallel lines (their midline,
 * spanning both segments). Returns `false` for unsupported pairs.
 */
export function addCenterLineBetween(
  db: AcDbDatabase,
  view: MlView,
  first: AcDbEntity,
  second: AcDbEntity
): boolean {
  let ok = false
  acapRunDatabaseEdit(db, 'CENTERLINE', () => {
    // Case 1: two circles/arcs — connect the centers with an overshoot.
    const a = centerOf(first)
    const b = centerOf(second)
    if (a && b) {
      const dx = b.center.x - a.center.x
      const dy = b.center.y - a.center.y
      const dist = Math.hypot(dx, dy)
      if (dist < 1e-9) return
      const ux = dx / dist
      const uy = dy / dist
      const ext = Math.max(dist * 0.1, Math.max(a.radius, b.radius) * 0.25)
      appendLine(
        db,
        view,
        { x: a.center.x - ux * ext, y: a.center.y - uy * ext },
        { x: b.center.x + ux * ext, y: b.center.y + uy * ext }
      )
      ok = true
      return
    }

    // Case 2: two parallel lines — midline spanning both segments.
    const l1 = lineEndpoints(first)
    const l2 = lineEndpoints(second)
    if (!l1 || !l2) return
    const d1x = l1.end.x - l1.start.x
    const d1y = l1.end.y - l1.start.y
    const d2x = l2.end.x - l2.start.x
    const d2y = l2.end.y - l2.start.y
    const len1 = Math.hypot(d1x, d1y)
    const len2 = Math.hypot(d2x, d2y)
    if (len1 < 1e-9 || len2 < 1e-9) return
    const ux = d1x / len1
    const uy = d1y / len1
    // Parallel when the 2D cross product of the directions vanishes.
    if (Math.abs(ux * (d2y / len2) - uy * (d2x / len2)) > 1e-6) return
    const mid1 = {
      x: (l1.start.x + l1.end.x) / 2,
      y: (l1.start.y + l1.end.y) / 2
    }
    const mid2 = {
      x: (l2.start.x + l2.end.x) / 2,
      y: (l2.start.y + l2.end.y) / 2
    }
    const origin = { x: (mid1.x + mid2.x) / 2, y: (mid1.y + mid2.y) / 2 }
    let tMin = Infinity
    let tMax = -Infinity
    for (const point of [l1.start, l1.end, l2.start, l2.end]) {
      const t = (point.x - origin.x) * ux + (point.y - origin.y) * uy
      tMin = Math.min(tMin, t)
      tMax = Math.max(tMax, t)
    }
    appendLine(
      db,
      view,
      { x: origin.x + ux * tMin, y: origin.y + uy * tMin },
      { x: origin.x + ux * tMax, y: origin.y + uy * tMax }
    )
    ok = true
  })
  return ok
}