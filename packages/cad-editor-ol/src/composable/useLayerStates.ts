import {
  AcApDocManager,
  AcApLayerService,
  acapRunServiceEdit
} from '@mlightcad/cad-simple-viewer'
import {
  AcCmColor,
  AcCmTransparency,
  type AcDbDatabase
} from '@mlightcad/data-model'

/**
 * Serializable per-layer row of a named layer state (AutoCAD `LAYERSTATE`).
 * Colors/transparency are stored as strings so the whole state survives
 * localStorage round-trips.
 */
export interface MlLayerStateRow {
  name: string
  isOn: boolean
  isFrozen: boolean
  isLocked: boolean
  /** {@link AcCmColor.toString} representation. */
  color: string
  linetype: string
  lineWeight: number
  /** {@link AcCmTransparency.toString} representation. */
  transparency: string
  isPlottable: boolean
}

/** Full named layer state: current layer plus every layer row. */
export interface MlLayerStateSnapshot {
  clayer: string
  layers: MlLayerStateRow[]
}

/** A saved, named layer state with creation metadata. */
export interface MlLayerStateEntry {
  name: string
  createdAt: number
  snapshot: MlLayerStateSnapshot
}

const STORAGE_PREFIX = 'ml-layer-states:'

function storageKey(fileName: string): string {
  return `${STORAGE_PREFIX}${fileName || 'untitled'}`
}

/** Loads the saved layer states of one drawing (newest first). */
export function loadLayerStates(fileName: string): MlLayerStateEntry[] {
  try {
    const raw = localStorage.getItem(storageKey(fileName))
    if (!raw) return []
    const parsed = JSON.parse(raw) as MlLayerStateEntry[]
    if (!Array.isArray(parsed)) return []
    return parsed.sort((a, b) => b.createdAt - a.createdAt)
  } catch {
    return []
  }
}

function persistLayerStates(fileName: string, entries: MlLayerStateEntry[]) {
  try {
    localStorage.setItem(storageKey(fileName), JSON.stringify(entries))
  } catch {
    // Storage may be unavailable (private mode); states stay in memory only.
  }
}

/**
 * Saves (or overwrites) a named layer state for the drawing.
 *
 * @returns The stored entry.
 */
export function saveLayerState(
  fileName: string,
  name: string,
  snapshot: MlLayerStateSnapshot
): MlLayerStateEntry {
  const entries = loadLayerStates(fileName).filter(e => e.name !== name)
  const entry: MlLayerStateEntry = { name, createdAt: Date.now(), snapshot }
  entries.unshift(entry)
  persistLayerStates(fileName, entries)
  return entry
}

/** Deletes a named layer state; returns `true` when it existed. */
export function deleteLayerState(fileName: string, name: string): boolean {
  const entries = loadLayerStates(fileName)
  const next = entries.filter(e => e.name !== name)
  if (next.length === entries.length) return false
  persistLayerStates(fileName, next)
  return true
}

/** Captures every layer's display state plus `CLAYER` from the database. */
export function captureLayerStateSnapshot(
  db: AcDbDatabase
): MlLayerStateSnapshot {
  const layers: MlLayerStateRow[] = []
  for (const record of db.tables.layerTable.newIterator()) {
    layers.push({
      name: record.name,
      isOn: !record.isOff,
      isFrozen: record.isFrozen,
      isLocked: record.isLocked,
      color: record.color.toString(),
      linetype: record.linetype,
      lineWeight: record.lineWeight,
      transparency: record.transparency.toString(),
      isPlottable: record.isPlottable
    })
  }
  return { clayer: db.clayer, layers }
}

/**
 * Restores a named layer state as one undoable edit: on/frozen/locked,
 * color, linetype, line weight, transparency, plottable and `CLAYER`.
 * Layers missing from the drawing are skipped; layers added since the
 * capture are left untouched (AutoCAD behavior).
 *
 * @returns `true` when at least one layer was restored.
 */
export function restoreLayerStateSnapshot(
  db: AcDbDatabase,
  snapshot: MlLayerStateSnapshot
): boolean {
  const service = new AcApLayerService(db)
  return acapRunServiceEdit(db, 'LAYERSTATE', () => {
    let restored = false
    for (const row of snapshot.layers) {
      if (!db.tables.layerTable.has(row.name)) continue
      service.setLayerOn(row.name, row.isOn)
      service.setLayerFrozen(row.name, row.isFrozen)
      service.setLayerLocked(row.name, row.isLocked)
      const color = AcCmColor.fromString(row.color)
      if (color) service.setLayerColor(row.name, color)
      service.setLayerLinetype(row.name, row.linetype)
      service.setLayerLineWeight(row.name, row.lineWeight)
      service.setLayerTransparency(
        row.name,
        AcCmTransparency.fromString(row.transparency)
      )
      service.setLayerPlottable(row.name, row.isPlottable)
      restored = true
    }
    if (restored && db.tables.layerTable.has(snapshot.clayer)) {
      db.clayer = snapshot.clayer
    }
    return restored
  })
}

/** Active document file name used as the persistence scope. */
export function layerStateFileName(): string {
  return AcApDocManager.instance?.curDocument?.fileName ?? ''
}

/** Active database, or `undefined` when no document is open. */
export function layerStateDatabase(): AcDbDatabase | undefined {
  return AcApDocManager.instance?.curDocument?.database
}