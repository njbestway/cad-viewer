import {
  AcDbArc,
  AcDbBlockTableRecord,
  AcDbCircle,
  AcDbEllipse,
  AcDbEntity,
  acdbHatchBoundaryEdgesFromEntity,
  AcDbLine,
  AcDbPolyline,
  AcDbSpline,
  type AcGeBoundaryEdgeType
} from '@mlightcad/data-model'

/**
 * One hatchable boundary entity with its cached XY extents.
 */
interface BoundaryItem {
  entity: AcDbEntity
  minX: number
  minY: number
  maxX: number
  maxY: number
}

/**
 * Tuning knobs for {@link AcApHatchBoundaryIndex}.
 */
export interface AcApHatchBoundaryIndexOptions {
  /**
   * Target number of boundary entities per grid cell. Smaller values make
   * each expansion batch cheaper but require more rings to reach a boundary.
   */
  entitiesPerCell?: number
  /**
   * Hard ceiling of rings expanded from one seed point. Bounds the work done
   * for a seed that sits in empty space.
   */
  maxRings?: number
}

/** Entity boxes covering more cells than this are indexed as oversized. */
const MAX_CELLS_PER_ENTITY = 64

/** Default number of rings expanded from one seed cell. */
const DEFAULT_MAX_RINGS = 160

/**
 * XY box used for cell range scans.
 */
export interface AcApHatchBoundaryBox {
  minX: number
  minY: number
  maxX: number
  maxY: number
}

/**
 * Returns true when {@link acdbHatchBoundaryEdgesFromEntity} supports the
 * entity type as a hatch boundary source.
 *
 * Kept in sync with the supported list of that helper: polyline, circle, arc,
 * line, ellipse and spline.
 */
function isHatchBoundaryEntity(entity: AcDbEntity) {
  return (
    entity instanceof AcDbPolyline ||
    entity instanceof AcDbCircle ||
    entity instanceof AcDbArc ||
    entity instanceof AcDbLine ||
    entity instanceof AcDbEllipse ||
    entity instanceof AcDbSpline
  )
}

/**
 * Uniform-grid spatial index over hatchable boundary entities.
 *
 * Why this exists: resolving a pick point used to convert **every** entity in
 * model space into boundary edges and then run a greedy endpoint-matching loop
 * solver (`AcGeLoop2d.buildFromEdges`, O(E²)) at four tolerances. On a mining
 * plan with ~60k boundary edges that is minutes of blocking work before the
 * first prompt even appears.
 *
 * The index lets the command resolve one seed point against a small local set
 * instead: entities are bucketed into grid cells by their extents, and
 * {@link expansionsFrom} yields the entities of expanding rings of cells around
 * the cursor. The caller stops expanding as soon as a loop containing the seed
 * is found, so a typical room costs a few hundred edges instead of tens of
 * thousands.
 */
export class AcApHatchBoundaryIndex {
  private readonly _items: BoundaryItem[]
  private readonly _cells: Map<string, number[]>
  private readonly _oversized: number[]
  private readonly _cellSize: number
  private readonly _originX: number
  private readonly _originY: number
  private readonly _maxRing: number
  private readonly _edgeCache = new Map<number, AcGeBoundaryEdgeType[]>()

  private constructor(
    items: BoundaryItem[],
    cells: Map<string, number[]>,
    oversized: number[],
    cellSize: number,
    originX: number,
    originY: number,
    maxRing: number
  ) {
    this._items = items
    this._cells = cells
    this._oversized = oversized
    this._cellSize = cellSize
    this._originX = originX
    this._originY = originY
    this._maxRing = maxRing
  }

  /**
   * Builds an index over the hatchable entities of one space.
   *
   * Cost is one pass over the space that reads each candidate's extents; no
   * boundary edges are produced until a seed point is resolved.
   *
   * @param space Space to index, normally model space.
   * @param options Optional tuning knobs.
   * @returns The index; empty when the space has no hatchable entities.
   */
  static build(
    space: AcDbBlockTableRecord,
    options: AcApHatchBoundaryIndexOptions = {}
  ): AcApHatchBoundaryIndex {
    const items: BoundaryItem[] = []
    let minX = Number.POSITIVE_INFINITY
    let minY = Number.POSITIVE_INFINITY
    let maxX = Number.NEGATIVE_INFINITY
    let maxY = Number.NEGATIVE_INFINITY

    for (const entity of space.newIterator()) {
      if (!isHatchBoundaryEntity(entity)) continue
      const item = readBoundaryItem(entity)
      if (!item) continue
      items.push(item)
      if (item.minX < minX) minX = item.minX
      if (item.minY < minY) minY = item.minY
      if (item.maxX > maxX) maxX = item.maxX
      if (item.maxY > maxY) maxY = item.maxY
    }

    const maxRing = options.maxRings ?? DEFAULT_MAX_RINGS
    if (items.length === 0) {
      return new AcApHatchBoundaryIndex([], new Map(), [], 1, 0, 0, 0)
    }

    const width = Math.max(maxX - minX, Number.EPSILON)
    const height = Math.max(maxY - minY, Number.EPSILON)
    const maxExtent = Math.max(width, height)
    const target = Math.max(options.entitiesPerCell ?? 8, 1)

    // Aim for `target` entities per cell, but keep the cell large enough that
    // `maxRing` rings cover a useful share of the drawing (a seed in the
    // middle of a room must be able to reach the room's walls) and small
    // enough that one cell never swallows the whole drawing.
    const ideal = Math.sqrt((width * height) / (items.length / target))
    const cellSize = clamp(ideal, maxExtent / 1024, maxExtent / 8)

    const cells = new Map<string, number[]>()
    const oversized: number[] = []
    const cellX = (x: number) => Math.floor((x - minX) / cellSize)
    const cellY = (y: number) => Math.floor((y - minY) / cellSize)

    items.forEach((item, index) => {
      const x0 = cellX(item.minX)
      const x1 = cellX(item.maxX)
      const y0 = cellY(item.minY)
      const y1 = cellY(item.maxY)
      const count = (x1 - x0 + 1) * (y1 - y0 + 1)
      // A drawing-long line would land in hundreds of cells and make every
      // query pay for it; keep those in a small always-included bucket.
      if (count > MAX_CELLS_PER_ENTITY) {
        oversized.push(index)
        return
      }
      for (let x = x0; x <= x1; x++) {
        for (let y = y0; y <= y1; y++) {
          const key = `${x},${y}`
          const bucket = cells.get(key)
          if (bucket) bucket.push(index)
          else cells.set(key, [index])
        }
      }
    })

    return new AcApHatchBoundaryIndex(
      items,
      cells,
      oversized,
      cellSize,
      minX,
      minY,
      maxRing
    )
  }

  /** Number of indexed boundary entities. */
  get entityCount() {
    return this._items.length
  }

  /** Edge length of one grid cell in drawing units. */
  get cellSize() {
    return this._cellSize
  }

  /**
   * Quantized cache key of the cell containing one point. Callers use it to
   * memoize resolutions for cursor moves that stay inside the same cell.
   */
  cellKeyOf(point: { x: number; y: number }) {
    if (this._items.length === 0) return '-1,-1'
    return `${this._cellX(point.x)},${this._cellY(point.y)}`
  }

  /**
   * Yields indices of boundary entities batch by batch while expanding rings
   * of grid cells around one seed point.
   *
   * Each batch contains only entities not produced by earlier batches, so the
   * caller can accumulate them and retry loop construction after every batch:
   * the expansion stops as soon as a containing loop is found. Entities whose
   * extents span more than {@link MAX_CELLS_PER_ENTITY} cells are delivered
   * first, so long walls are never missed by a narrow expansion.
   *
   * @param seed Seed point in drawing XY coordinates.
   * @param maxRings Optional override of the expansion ceiling.
   */
  *expansionsFrom(
    seed: { x: number; y: number },
    maxRings = this._maxRing
  ): Generator<number[], void, void> {
    if (this._items.length === 0) return

    const seen = new Set<number>()

    if (this._oversized.length > 0) {
      const batch = this.collectNew(this._oversized, seen)
      if (batch.length > 0) yield batch
    }

    const cx = this._cellX(seed.x)
    const cy = this._cellY(seed.y)
    for (let ring = 0; ring <= maxRings; ring++) {
      const batch: number[] = []
      const visit = (x: number, y: number) => {
        const bucket = this._cells.get(`${x},${y}`)
        if (!bucket) return
        for (const index of bucket) {
          if (seen.has(index)) continue
          seen.add(index)
          batch.push(index)
        }
      }

      if (ring === 0) {
        visit(cx, cy)
      } else {
        for (let dx = -ring; dx <= ring; dx++) {
          visit(cx + dx, cy - ring)
          visit(cx + dx, cy + ring)
        }
        for (let dy = -ring + 1; dy <= ring - 1; dy++) {
          visit(cx - ring, cy + dy)
          visit(cx + ring, cy + dy)
        }
      }

      if (batch.length > 0) yield batch
    }
  }

  /**
   * Returns the indices of entities whose cells intersect one XY box.
   *
   * Used to pull nested islands into the solve once the containing loop is
   * known. Returns an empty array when the box would span more than
   * `maxCells` cells, so a drawing-wide outer boundary cannot silently turn a
   * local resolution back into a full-drawing one.
   *
   * @param box XY box to scan.
   * @param maxCells Ceiling of cells scanned for one box.
   */
  entitiesInBox(box: AcApHatchBoundaryBox, maxCells = 2048): number[] {
    if (this._items.length === 0) return []
    if (!this.boxScanFits(box, maxCells)) return []
    const x0 = this._cellX(box.minX)
    const x1 = this._cellX(box.maxX)
    const y0 = this._cellY(box.minY)
    const y1 = this._cellY(box.maxY)

    const result: number[] = []
    const seen = new Set<number>()
    // Oversized entities live outside the cell map, so filter them by box
    // intersection here; including every long wall regardless of position
    // would drag drawing-wide edges back into a local solve.
    for (const index of this._oversized) {
      if (seen.has(index)) continue
      seen.add(index)
      const item = this._items[index]
      if (
        item.maxX < box.minX ||
        item.minX > box.maxX ||
        item.maxY < box.minY ||
        item.minY > box.maxY
      ) {
        continue
      }
      result.push(index)
    }
    for (let x = x0; x <= x1; x++) {
      for (let y = y0; y <= y1; y++) {
        const bucket = this._cells.get(`${x},${y}`)
        if (!bucket) continue
        for (const index of bucket) {
          if (seen.has(index)) continue
          seen.add(index)
          result.push(index)
        }
      }
    }
    return result
  }

  /**
   * Returns true when {@link entitiesInBox} would actually scan the box.
   *
   * Lets callers tell "nothing inside the box" apart from "too much inside the
   * box to scan": the second state means the interior of a picked loop is
   * unknown, which has to be reported instead of silently treated as empty.
   *
   * @param box XY box to scan.
   * @param maxCells Ceiling of cells scanned for one box.
   */
  boxScanFits(box: AcApHatchBoundaryBox, maxCells = 2048) {
    if (this._items.length === 0) return true
    const x0 = this._cellX(box.minX)
    const x1 = this._cellX(box.maxX)
    const y0 = this._cellY(box.minY)
    const y1 = this._cellY(box.maxY)
    return (x1 - x0 + 1) * (y1 - y0 + 1) <= maxCells
  }

  /**
   * Boundary edges of one indexed entity; converted once and cached.
   *
   * @param index Entity index from {@link expansionsFrom} or
   *   {@link entitiesInBox}.
   */
  edgesOf(index: number) {
    let edges = this._edgeCache.get(index)
    if (!edges) {
      edges = acdbHatchBoundaryEdgesFromEntity(this._items[index].entity)
      this._edgeCache.set(index, edges)
    }
    return edges
  }

  private collectNew(indices: number[], seen: Set<number>) {
    const batch: number[] = []
    for (const index of indices) {
      if (seen.has(index)) continue
      seen.add(index)
      batch.push(index)
    }
    return batch
  }

  private _cellX(x: number) {
    return Math.floor((x - this._originX) / this._cellSize)
  }

  private _cellY(y: number) {
    return Math.floor((y - this._originY) / this._cellSize)
  }
}

/**
 * Reads XY extents of one entity, or `null` when they are unusable.
 */
function readBoundaryItem(entity: AcDbEntity): BoundaryItem | null {
  let box
  try {
    box = entity.geometricExtents
  } catch {
    return null
  }
  if (!box) return null
  const minX = box.min.x
  const minY = box.min.y
  const maxX = box.max.x
  const maxY = box.max.y
  if (
    !Number.isFinite(minX) ||
    !Number.isFinite(minY) ||
    !Number.isFinite(maxX) ||
    !Number.isFinite(maxY) ||
    minX > maxX ||
    minY > maxY
  ) {
    return null
  }
  return { entity, minX, minY, maxX, maxY }
}

function clamp(value: number, min: number, max: number) {
  if (!Number.isFinite(value)) return Math.max(min, Number.EPSILON)
  return Math.min(Math.max(value, min), max)
}
