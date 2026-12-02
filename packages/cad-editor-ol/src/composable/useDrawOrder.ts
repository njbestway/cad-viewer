import { AcApDocManager } from '@mlightcad/cad-simple-viewer'
import {
  AcDbDatabase,
  AcDbEntity,
  AcDbObjectId,
  AcDbSortentsTable
} from '@mlightcad/data-model'

/**
 * DRAWORDER ordering options (AutoCAD `DRAWORDER` keyword set).
 * - front / back: move the selection to the top / bottom of the draw order
 * - above / under: move the selection immediately above / below a reference
 */
export type MlDrawOrderMode = 'front' | 'back' | 'above' | 'under'

/**
 * Databases whose sortents changes already drive a visual rebuild. The
 * subscription lives for the database lifetime; a WeakSet keeps it from
 * leaking or double-installing when DRAWORDER runs repeatedly.
 */
const syncedDatabases = new WeakSet<AcDbDatabase>()

/** Sortents are stored per space; model space uses its BTR objectId as key. */
function sortentsKey(db: AcDbDatabase): string {
  return db.tables.blockTable.modelSpace.objectId
}

/** Live model-space entity ids in creation (append) order. */
function liveModelSpaceIds(db: AcDbDatabase): AcDbObjectId[] {
  const ids: AcDbObjectId[] = []
  for (const entity of db.tables.blockTable.modelSpace.newIterator()) {
    ids.push(entity.objectId)
  }
  return ids
}

/**
 * Current full draw order (back → front): the persisted sortents order first
 * (erased ids dropped), then any entities created since the last reorder
 * appended on top in creation order.
 */
export function getDrawOrder(db: AcDbDatabase): AcDbObjectId[] {
  const live = liveModelSpaceIds(db)
  const liveSet = new Set(live)
  const table = db.objects.sortentsTable.getAt(sortentsKey(db))
  const order: AcDbObjectId[] = []
  const seen = new Set<AcDbObjectId>()
  if (table) {
    for (const id of table.entityIds) {
      if (liveSet.has(id) && !seen.has(id)) {
        order.push(id)
        seen.add(id)
      }
    }
  }
  for (const id of live) {
    if (!seen.has(id)) {
      order.push(id)
      seen.add(id)
    }
  }
  return order
}

/**
 * Computes the new full order after moving `selectedIds` (relative order
 * preserved) according to `mode`. `referenceId` is required for above/under.
 */
export function reorderDrawOrder(
  order: AcDbObjectId[],
  selectedIds: AcDbObjectId[],
  mode: MlDrawOrderMode,
  referenceId?: AcDbObjectId
): AcDbObjectId[] {
  const selected = new Set(selectedIds)
  const rest = order.filter(id => !selected.has(id))
  const sel = order.filter(id => selected.has(id))
  switch (mode) {
    case 'front':
      return [...rest, ...sel]
    case 'back':
      return [...sel, ...rest]
    case 'above': {
      const idx = referenceId ? rest.indexOf(referenceId) : -1
      if (idx < 0) return [...rest, ...sel]
      return [...rest.slice(0, idx + 1), ...sel, ...rest.slice(idx + 1)]
    }
    case 'under': {
      const idx = referenceId ? rest.indexOf(referenceId) : -1
      if (idx < 0) return [...sel, ...rest]
      return [...rest.slice(0, idx), ...sel, ...rest.slice(idx)]
    }
    default:
      return order
  }
}

/**
 * Persists a new draw order as a fresh SORTENTSTABLE replacing the previous
 * one. Must run inside an active write transaction: `setAt` records the
 * remove + append so the whole reorder is a single undo step.
 */
export function applyDrawOrder(
  db: AcDbDatabase,
  selectedIds: AcDbObjectId[],
  mode: MlDrawOrderMode,
  referenceId?: AcDbObjectId
): AcDbObjectId[] {
  const order = reorderDrawOrder(
    getDrawOrder(db),
    selectedIds,
    mode,
    referenceId
  )
  const table = new AcDbSortentsTable()
  table.entityIds = order
  db.objects.sortentsTable.setAt(sortentsKey(db), table)
  return order
}

/**
 * Rebuilds the model-space render in the persisted draw order. The renderer
 * assigns occlusion Z by add order, so removing then re-adding every entity
 * in the target sequence is what makes the order visible.
 */
export function rebuildDrawOrder(db: AcDbDatabase): void {
  const view = AcApDocManager.instance.curView
  const byId = new Map<AcDbObjectId, AcDbEntity>()
  for (const entity of db.tables.blockTable.modelSpace.newIterator()) {
    byId.set(entity.objectId, entity)
  }
  if (byId.size === 0) return
  const ordered = getDrawOrder(db)
    .map(id => byId.get(id))
    .filter((entity): entity is AcDbEntity => entity != null)
  view.removeEntity([...byId.values()])
  view.addEntity(ordered)
}

/**
 * Installs a one-time subscription that re-applies the visual draw order
 * whenever the model-space sortents table changes — on the command commit
 * and on undo/redo replay alike. Multiple notifications raised in one event
 * batch coalesce into a single rebuild via a microtask.
 */
export function installDrawOrderSync(db: AcDbDatabase): void {
  if (syncedDatabases.has(db)) return
  syncedDatabases.add(db)
  const key = sortentsKey(db)
  let pending = false
  const schedule = () => {
    if (pending) return
    pending = true
    queueMicrotask(() => {
      pending = false
      rebuildDrawOrder(db)
    })
  }
  const handler = (args: { key: string }) => {
    if (args.key === key) schedule()
  }
  db.events.dictObjetSet.addEventListener(handler)
  db.events.dictObjectErased.addEventListener(handler)
}