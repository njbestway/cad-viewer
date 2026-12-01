import {
  AcApDocManager,
  AcApEntityService,
  AcApLayerService,
  acapRunServiceEdit
} from '@mlightcad/cad-simple-viewer'
import type { AcDbDatabase, AcDbEntity, AcDbObjectId } from '@mlightcad/data-model'
import { reactive } from 'vue'

/**
 * Display traits MATCHPROP can copy from a source object to destination
 * objects. Mirrors the basic-properties grid of AutoCAD's Property Settings
 * dialog (command `MATCHPROP` → Settings).
 */
export interface MlMatchPropSettings {
  color: boolean
  layer: boolean
  lineType: boolean
  lineWeight: boolean
  linetypeScale: boolean
  transparency: boolean
  visibility: boolean
}

const STORAGE_KEY = 'ml-matchprop-settings'

const DEFAULT_SETTINGS: MlMatchPropSettings = {
  color: true,
  layer: true,
  lineType: true,
  lineWeight: true,
  linetypeScale: true,
  transparency: false,
  visibility: false
}

function loadSettings(): MlMatchPropSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return { ...DEFAULT_SETTINGS }
    const parsed = JSON.parse(raw) as Partial<MlMatchPropSettings>
    return { ...DEFAULT_SETTINGS, ...parsed }
  } catch {
    return { ...DEFAULT_SETTINGS }
  }
}

/** Shared, persisted MATCHPROP property settings (one grid for the session). */
export const matchPropSettings = reactive<MlMatchPropSettings>(loadSettings())

/** Persists the current settings grid to localStorage. */
export function saveMatchPropSettings() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(matchPropSettings))
  } catch {
    // Storage may be unavailable (private mode); settings stay in memory.
  }
}

/**
 * Copies the enabled display traits from `source` onto an opened `target`.
 * Uses the shared {@link AcApEntityService.copyDisplayTraits} when every trait
 * is enabled; otherwise copies field by field so the grid is honored exactly.
 */
function copyTraits(
  source: AcDbEntity,
  target: AcDbEntity,
  settings: MlMatchPropSettings
) {
  if (
    settings.color &&
    settings.layer &&
    settings.lineType &&
    settings.lineWeight &&
    settings.linetypeScale &&
    settings.transparency &&
    settings.visibility
  ) {
    AcApEntityService.copyDisplayTraits(source, target)
    return
  }
  if (settings.layer) target.layer = source.layer
  if (settings.color) target.color = source.color.clone()
  if (settings.lineType) target.lineType = source.lineType
  if (settings.lineWeight) target.lineWeight = source.lineWeight
  if (settings.linetypeScale) target.linetypeScale = source.linetypeScale
  if (settings.transparency) target.transparency = source.transparency
  if (settings.visibility) target.visibility = source.visibility
}

/**
 * Applies MATCHPROP from one source object to many destination objects as a
 * single undoable edit. Objects on locked layers and the source itself are
 * skipped (AutoCAD behavior).
 *
 * @param db - Active drawing database.
 * @param sourceId - Object id of the source object.
 * @param targetIds - Object ids of the destination objects.
 * @param settings - Which traits to copy.
 * @returns Number of destination objects actually updated.
 */
export function applyMatchProperties(
  db: AcDbDatabase,
  sourceId: AcDbObjectId,
  targetIds: AcDbObjectId[],
  settings: MlMatchPropSettings = matchPropSettings
): number {
  const blockTable = db.tables.blockTable
  const source = blockTable.getEntityById(sourceId)
  if (!source) return 0
  const uniqueTargets = Array.from(new Set(targetIds)).filter(
    id => id !== sourceId
  )
  if (uniqueTargets.length === 0) return 0

  return acapRunServiceEdit(db, 'MATCHPROP', () => {
    let count = 0
    for (const id of uniqueTargets) {
      const existing = blockTable.getEntityById(id)
      if (!existing || AcApLayerService.isEntityOnLockedLayer(db, existing)) {
        continue
      }
      const target = db.openEntityForWrite(id)
      if (!target) continue
      copyTraits(source, target, settings)
      count++
    }
    return count
  })
}

/**
 * Resolves the active database, or `undefined` when no document is open.
 * Convenience shared by the MATCHPROP command and its settings dialog.
 */
export function matchPropDatabase(): AcDbDatabase | undefined {
  return AcApDocManager.instance?.curDocument?.database
}