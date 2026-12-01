import {
  AcApDocManager,
  AcApLayerService,
  acapRunServiceEdit
} from '@mlightcad/cad-simple-viewer'
import {
  AcDbBlockReference,
  type AcDbBlockTableRecord,
  type AcDbDatabase,
  AcDbDimension,
  type AcDbEntity,
  AcDbMText,
  AcDbShape,
  AcDbText} from '@mlightcad/data-model'

/** Symbol-table categories the PURGE dialog can clean up. */
export type MlPurgeCategory =
  | 'blocks'
  | 'layers'
  | 'linetypes'
  | 'textStyles'
  | 'dimStyles'

/** One unused symbol-table record offered for purging. */
export interface MlPurgeItem {
  category: MlPurgeCategory
  name: string
}

/** Symbol names normalized for case-insensitive comparison. */
function norm(name: string): string {
  return name.toLowerCase()
}

interface PurgeReferences {
  blocks: Set<string>
  layers: Set<string>
  linetypes: Set<string>
  textStyles: Set<string>
  dimStyles: Set<string>
}

/** Records every entity references (layer/linetype always, style by type). */
function scanEntity(entity: AcDbEntity, refs: PurgeReferences) {
  refs.layers.add(norm(entity.layer))
  refs.linetypes.add(norm(entity.lineType))
  if (entity instanceof AcDbBlockReference) {
    refs.blocks.add(norm(entity.blockName))
  }
  if (
    entity instanceof AcDbText ||
    entity instanceof AcDbMText ||
    entity instanceof AcDbShape
  ) {
    refs.textStyles.add(norm(entity.styleName))
  }
  if (entity instanceof AcDbDimension) {
    const style = entity.dimensionStyle
    if (style) refs.dimStyles.add(norm(style.name))
  }
}

function scanRecord(record: AcDbBlockTableRecord, refs: PurgeReferences) {
  for (const entity of record.newIterator()) {
    scanEntity(entity, refs)
  }
}

/**
 * Scans every symbol table for records no entity references (AutoCAD
 * `PURGE`). Blocks use a fixed-point pass so blocks referenced only by other
 * *used* blocks survive; layers/linetypes/styles are counted across all
 * block definitions (conservative — refresh after purging blocks to reveal
 * nested leftovers).
 *
 * Protected: layouts, xrefs, anonymous blocks (`*`), layer `0`/`Defpoints`,
 * the current layer/text style/dim style, `ByLayer`/`ByBlock`/`Continuous`
 * linetypes and `Standard` styles.
 */
export function collectPurgeableItems(db: AcDbDatabase): MlPurgeItem[] {
  const { blockTable, layerTable, linetypeTable, textStyleTable, dimStyleTable } =
    db.tables
  const records: AcDbBlockTableRecord[] = [...blockTable.newIterator()]

  const refs: PurgeReferences = {
    blocks: new Set(),
    layers: new Set(['0', 'defpoints', norm(db.clayer)]),
    linetypes: new Set(['bylayer', 'byblock', 'continuous']),
    textStyles: new Set(['standard', norm(db.textstyle)]),
    dimStyles: new Set(['standard', norm(db.dimstyle)])
  }

  // Roots: layouts and xrefs are always kept; scan their entities first.
  const scanned = new Set<string>()
  for (const record of records) {
    if (record.isModelSapce || record.isPaperSapce || record.isXref) {
      const key = norm(record.name)
      scanned.add(key)
      refs.blocks.add(key)
      scanRecord(record, refs)
    }
  }

  // Fixed point: a block referenced by a scanned block is kept as well.
  let changed = true
  while (changed) {
    changed = false
    for (const record of records) {
      const key = norm(record.name)
      if (scanned.has(key) || !refs.blocks.has(key)) continue
      scanned.add(key)
      // Anonymous blocks stay protected but their content still counts.
      scanRecord(record, refs)
      changed = true
    }
  }

  const items: MlPurgeItem[] = []
  for (const record of records) {
    if (
      record.isModelSapce ||
      record.isPaperSapce ||
      record.isXref ||
      record.name.startsWith('*')
    ) {
      continue
    }
    if (!refs.blocks.has(norm(record.name))) {
      items.push({ category: 'blocks', name: record.name })
    }
  }
  for (const record of layerTable.newIterator()) {
    if (!refs.layers.has(norm(record.name))) {
      items.push({ category: 'layers', name: record.name })
    }
  }
  for (const record of linetypeTable.newIterator()) {
    if (!refs.linetypes.has(norm(record.name))) {
      items.push({ category: 'linetypes', name: record.name })
    }
  }
  for (const record of textStyleTable.newIterator()) {
    if (!refs.textStyles.has(norm(record.name))) {
      items.push({ category: 'textStyles', name: record.name })
    }
  }
  for (const record of dimStyleTable.newIterator()) {
    if (!refs.dimStyles.has(norm(record.name))) {
      items.push({ category: 'dimStyles', name: record.name })
    }
  }
  return items
}

/**
 * Removes the selected unused records as one undoable edit. Layers go
 * through {@link AcApLayerService.deleteLayer} so layer events and undo
 * snapshots stay consistent with the layer manager.
 *
 * @returns Number of records actually removed.
 */
export function purgeItems(db: AcDbDatabase, items: MlPurgeItem[]): number {
  if (items.length === 0) return 0
  return acapRunServiceEdit(db, 'PURGE', () => {
    const layerService = new AcApLayerService(db)
    let count = 0
    for (const item of items) {
      switch (item.category) {
        case 'layers':
          if (layerService.deleteLayer(item.name).ok) count++
          break
        case 'blocks':
          if (db.tables.blockTable.remove(item.name)) count++
          break
        case 'linetypes':
          if (db.tables.linetypeTable.remove(item.name)) count++
          break
        case 'textStyles':
          if (db.tables.textStyleTable.remove(item.name)) count++
          break
        case 'dimStyles':
          if (db.tables.dimStyleTable.remove(item.name)) count++
          break
      }
    }
    return count
  })
}

/** Active database, or `undefined` when no document is open. */
export function purgeDatabase(): AcDbDatabase | undefined {
  return AcApDocManager.instance?.curDocument?.database
}