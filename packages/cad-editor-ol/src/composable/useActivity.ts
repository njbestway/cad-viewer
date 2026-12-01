import {
  type AcApDocManager,
  type AcEdCommandEventArgs
} from '@mlightcad/cad-simple-viewer'
import type {
  AcDbDatabase,
  AcDbEntityEventArgs,
  AcDbLayerEventArgs
} from '@mlightcad/data-model'
import { ref, shallowRef } from 'vue'

/** Kind of activity recorded on the insights timeline. */
export type MlActivityKind =
  | 'command'
  | 'entityAdded'
  | 'entityModified'
  | 'entityErased'
  | 'layerAdded'
  | 'layerModified'
  | 'layerErased'

/** One timeline entry (consecutive identical events are coalesced). */
export interface MlActivityEvent {
  id: string
  /** Drawing the event belongs to (persistence scope). */
  fileName: string
  time: number
  kind: MlActivityKind
  /** Command global name, layer name or entity type summary. */
  label: string
  /** Number of coalesced occurrences / entities. */
  count: number
}

const DB_NAME = 'ml-cad-activity'
const STORE_NAME = 'events'
const MAX_EVENTS = 500
const COALESCE_MS = 1500
const RECORDING_KEY = 'ml-activity-recording'

let dbPromise: Promise<IDBDatabase | undefined> | undefined

/** Opens (once) the IndexedDB database; resolves undefined when unavailable. */
function openActivityDb(): Promise<IDBDatabase | undefined> {
  if (!dbPromise) {
    dbPromise = new Promise(resolve => {
      if (typeof indexedDB === 'undefined') {
        resolve(undefined)
        return
      }
      const request = indexedDB.open(DB_NAME, 1)
      request.onupgradeneeded = () => {
        const db = request.result
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          const store = db.createObjectStore(STORE_NAME, { keyPath: 'id' })
          store.createIndex('fileName_time', ['fileName', 'time'])
        }
      }
      request.onsuccess = () => resolve(request.result)
      request.onerror = () => resolve(undefined)
    })
  }
  return dbPromise
}

async function idbPut(event: MlActivityEvent): Promise<void> {
  const db = await openActivityDb()
  if (!db) return
  await new Promise<void>(resolve => {
    const tx = db.transaction(STORE_NAME, 'readwrite')
    tx.objectStore(STORE_NAME).put(event)
    tx.oncomplete = () => resolve()
    tx.onerror = () => resolve()
    tx.onabort = () => resolve()
  })
}

async function idbDelete(id: string): Promise<void> {
  const db = await openActivityDb()
  if (!db) return
  await new Promise<void>(resolve => {
    const tx = db.transaction(STORE_NAME, 'readwrite')
    tx.objectStore(STORE_NAME).delete(id)
    tx.oncomplete = () => resolve()
    tx.onerror = () => resolve()
    tx.onabort = () => resolve()
  })
}

/** Loads the persisted timeline of one drawing, newest first. */
export async function loadActivityEvents(
  fileName: string
): Promise<MlActivityEvent[]> {
  const db = await openActivityDb()
  if (!db) return []
  return new Promise(resolve => {
    const tx = db.transaction(STORE_NAME, 'readonly')
    const index = tx.objectStore(STORE_NAME).index('fileName_time')
    const request = index.getAll(IDBKeyRange.bound([fileName, 0], [fileName, Infinity]))
    request.onsuccess = () => {
      const rows = (request.result as MlActivityEvent[]) ?? []
      resolve(rows.sort((a, b) => b.time - a.time).slice(0, MAX_EVENTS))
    }
    request.onerror = () => resolve([])
  })
}

async function idbClear(fileName: string): Promise<void> {
  const rows = await loadActivityEvents(fileName)
  await Promise.all(rows.map(row => idbDelete(row.id)))
}

function entityLabel(args: AcDbEntityEventArgs): string {
  return Array.isArray(args.entity)
    ? `${args.entity.length} objects`
    : args.entity.type
}

function entityCount(args: AcDbEntityEventArgs): number {
  return Array.isArray(args.entity) ? args.entity.length : 1
}

/**
 * Creates the app-lifetime activity recorder: records command runs and
 * entity/layer changes of the active drawing onto a coalesced timeline,
 * persisted to IndexedDB per file so the history survives reloads (AutoCAD
 * 2026 Activity Insights). Recording can be paused; the palette renders
 * {@link MlActivityApi.events}. Started once at app registration so commands
 * run before the palette is first opened are still captured.
 */
function createActivityRecorder(editor: AcApDocManager) {
  const events = shallowRef<MlActivityEvent[]>([])
  const recording = ref(localStorage.getItem(RECORDING_KEY) !== '0')
  let observedDatabase: AcDbDatabase | undefined
  let loading = false
  let commandSubscribed = false

  // The doc manager exists before its first session; context accessors throw
  // until a document is active, so every read goes through this guard.
  const safeCurDocument = () => {
    try {
      return editor.curDocument
    } catch {
      return undefined
    }
  }

  const currentFileName = () => safeCurDocument()?.fileName ?? ''

  const setRecording = (value: boolean) => {
    recording.value = value
    try {
      localStorage.setItem(RECORDING_KEY, value ? '1' : '0')
    } catch {
      // Storage unavailable; the toggle still applies for this session.
    }
  }

  /** Appends (or coalesces into the newest) one timeline entry. */
  const push = (kind: MlActivityKind, label: string, count = 1) => {
    if (!recording.value || loading) return
    const fileName = currentFileName()
    const now = Date.now()
    const list = events.value
    const last = list[0]
    if (
      last &&
      last.fileName === fileName &&
      last.kind === kind &&
      last.label === label &&
      now - last.time < COALESCE_MS
    ) {
      const merged: MlActivityEvent = {
        ...last,
        time: now,
        count: last.count + count
      }
      events.value = [merged, ...list.slice(1)]
      void idbPut(merged)
      return
    }
    const event: MlActivityEvent = {
      id: `${now}-${Math.random().toString(36).slice(2, 8)}`,
      fileName,
      time: now,
      kind,
      label,
      count
    }
    const next = [event, ...list]
    const overflow = next.splice(MAX_EVENTS)
    events.value = next
    void idbPut(event)
    for (const dropped of overflow) void idbDelete(dropped.id)
  }

  const handleCommandEnded = (args: AcEdCommandEventArgs) => {
    push('command', args.command.globalName)
  }
  /** Subscribes once the inner editor exists; retried on document activation. */
  const ensureCommandSubscription = () => {
    if (commandSubscribed) return
    try {
      editor.editor.events.commandEnded.addEventListener(handleCommandEnded)
      commandSubscribed = true
    } catch {
      // No active session yet; handleDocumentActivated retries.
    }
  }
  const handleEntityAppended = (args: AcDbEntityEventArgs) => {
    push('entityAdded', entityLabel(args), entityCount(args))
  }
  const handleEntityModified = (args: AcDbEntityEventArgs) => {
    push('entityModified', entityLabel(args), entityCount(args))
  }
  const handleEntityErased = (args: AcDbEntityEventArgs) => {
    push('entityErased', entityLabel(args), entityCount(args))
  }
  const handleLayerAppended = (args: AcDbLayerEventArgs) => {
    push('layerAdded', args.layer.name)
  }
  const handleLayerModified = (args: AcDbLayerEventArgs) => {
    push('layerModified', args.layer.name)
  }
  const handleLayerErased = (args: AcDbLayerEventArgs) => {
    push('layerErased', args.layer.name)
  }

  function observeDatabase(db?: AcDbDatabase) {
    if (observedDatabase === db) return
    if (observedDatabase) {
      const events = observedDatabase.events
      events.entityAppended.removeEventListener(handleEntityAppended)
      events.entityModified.removeEventListener(handleEntityModified)
      events.entityErased.removeEventListener(handleEntityErased)
      events.layerAppended.removeEventListener(handleLayerAppended)
      events.layerModified.removeEventListener(handleLayerModified)
      events.layerErased.removeEventListener(handleLayerErased)
    }
    observedDatabase = db
    if (!db) return
    db.events.entityAppended.addEventListener(handleEntityAppended)
    db.events.entityModified.addEventListener(handleEntityModified)
    db.events.entityErased.addEventListener(handleEntityErased)
    db.events.layerAppended.addEventListener(handleLayerAppended)
    db.events.layerModified.addEventListener(handleLayerModified)
    db.events.layerErased.addEventListener(handleLayerErased)
  }

  /** Reloads the persisted timeline when another drawing is activated. */
  const refresh = async () => {
    loading = true
    events.value = await loadActivityEvents(currentFileName())
    loading = false
  }

  const handleDocumentActivated = () => {
    ensureCommandSubscription()
    observeDatabase(safeCurDocument()?.database)
    void refresh()
  }

  /** Clears the persisted timeline of the active drawing. */
  const clear = async () => {
    const fileName = currentFileName()
    events.value = []
    await idbClear(fileName)
  }

  ensureCommandSubscription()
  editor.events.documentActivated.addEventListener(handleDocumentActivated)
  observeDatabase(safeCurDocument()?.database)
  void refresh()

  return {
    /** Newest-first timeline of the active drawing. */
    events,
    /** Whether new activity is being recorded. */
    recording,
    setRecording,
    refresh,
    clear
  }
}

/** Return type of the shared activity recorder. */
export type MlActivityApi = ReturnType<typeof createActivityRecorder>

let sharedRecorder: MlActivityApi | undefined

/**
 * Starts the singleton activity recorder (idempotent). Called at app
 * registration so the timeline captures activity from the first command,
 * not only after the Activity Insights palette is opened.
 */
export function startActivityRecording(editor: AcApDocManager): void {
  if (!sharedRecorder) {
    sharedRecorder = createActivityRecorder(editor)
  }
}

/**
 * Activity Insights composable: returns the shared app-lifetime recorder so
 * every palette instance renders the same live timeline.
 */
export function useActivity(editor: AcApDocManager): MlActivityApi {
  startActivityRecording(editor)
  return sharedRecorder!
}