import {
  acedEntityToShapeFeature,
  type AcEdPoint2d,
  type AcEdShapeFeature
} from '@mlightcad/cad-simple-viewer'
import type { AcDbDatabase, AcDbObjectId } from '@mlightcad/data-model'

/** AutoCAD OVERKILL's default numeric tolerance. */
export const ML_OVERKILL_DEFAULT_TOLERANCE = 1e-6

/**
 * Finds duplicate objects among `ids`: entities whose geometry coincides
 * within `tolerance` on the same layer. Reuses the Smart Blocks shape
 * fingerprint (`acedEntityToShapeFeature`), so polylines stored with
 * different vertex splits, reversed drawing direction or a rotated start
 * vertex still compare equal, and text only matches identical content.
 *
 * Candidates are bucketed by kind plus a spatial hash of the feature center
 * (cell size = tolerance, 3×3 neighborhood), keeping the cost near-linear;
 * each bucket entry is then verified pairwise within tolerance. The first
 * entity of every duplicate group is kept, the rest are returned in input
 * order. Unsupported types (dimensions, images, ...) are never reported.
 */
export function findDuplicateIds(
  db: AcDbDatabase,
  ids: AcDbObjectId[],
  tolerance: number = ML_OVERKILL_DEFAULT_TOLERANCE
): AcDbObjectId[] {
  const tol = tolerance > 0 ? tolerance : ML_OVERKILL_DEFAULT_TOLERANCE
  const blockTable = db.tables.blockTable
  // kind -> cell key -> kept representatives landing in that cell.
  const buckets = new Map<string, Map<string, AcEdShapeFeature<AcDbObjectId>[]>>()
  const duplicates: AcDbObjectId[] = []

  for (const id of ids) {
    const entity = blockTable.getEntityById(id)
    // Erased entities no longer resolve through the handle registry.
    if (!entity) continue
    const feature = acedEntityToShapeFeature(entity, id)
    if (!feature) continue

    let cells = buckets.get(feature.kind)
    if (!cells) buckets.set(feature.kind, (cells = new Map()))
    const cx = Math.floor(feature.center.x / tol)
    const cy = Math.floor(feature.center.y / tol)

    let matched = false
    for (let dx = -1; dx <= 1 && !matched; dx++) {
      for (let dy = -1; dy <= 1 && !matched; dy++) {
        const list = cells.get(`${cx + dx},${cy + dy}`)
        if (!list) continue
        for (const kept of list) {
          if (featuresCoincide(feature, kept, tol)) {
            duplicates.push(id)
            matched = true
            break
          }
        }
      }
    }
    if (!matched) {
      const key = `${cx},${cy}`
      const list = cells.get(key)
      if (list) list.push(feature)
      else cells.set(key, [feature])
    }
  }
  return duplicates
}

/** True when two fingerprints describe the same geometry within `tol`. */
function featuresCoincide(
  a: AcEdShapeFeature<unknown>,
  b: AcEdShapeFeature<unknown>,
  tol: number
): boolean {
  if (a.kind !== b.kind || a.label !== b.label) return false
  if (!pointsCoincide(a.center, b.center, tol)) return false
  if (Math.abs(a.size - b.size) > tol) return false
  if (a.points.length !== b.points.length) return false
  return pointSetsCoincide(a.points, b.points, tol)
}

function pointsCoincide(a: AcEdPoint2d, b: AcEdPoint2d, tol: number): boolean {
  const dx = a.x - b.x
  const dy = a.y - b.y
  return dx * dx + dy * dy <= tol * tol
}

/**
 * Order-independent bijection check: every point of `a` must pair with a
 * distinct point of `b` within tolerance. Feature point counts are small
 * (≤ 32 path samples), so the greedy pairing is cheap.
 */
function pointSetsCoincide(
  a: AcEdPoint2d[],
  b: AcEdPoint2d[],
  tol: number
): boolean {
  const used = new Array<boolean>(b.length).fill(false)
  for (const p of a) {
    let found = false
    for (let i = 0; i < b.length; i++) {
      if (used[i]) continue
      if (pointsCoincide(p, b[i], tol)) {
        used[i] = true
        found = true
        break
      }
    }
    if (!found) return false
  }
  return true
}