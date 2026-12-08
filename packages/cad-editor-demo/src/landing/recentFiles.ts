/**
 * Recent drawings for the demo landing page.
 *
 * Metadata lives in localStorage. Bytes of a local file cannot be stored, so
 * the current page keeps the {@link File} in memory and Chromium file handles
 * are kept in IndexedDB for reopen after a reload.
 *
 * Restoring a local file after reload needs the File System Access API
 * (`showOpenFilePicker` + persisted handles). Without it, same-tab session
 * files still work; otherwise the host should prompt the user to re-select.
 */

export const RECENT_FILES_STORAGE_KEY = 'mlightcad.recentFiles.cad-viewer'
export const MAX_RECENT_FILES = 16

/** True when this window can open files with a re-readable handle. */
export function isFileSystemAccessSupported(
  win: Window & { showOpenFilePicker?: unknown } = window
): boolean {
  return typeof win.showOpenFilePicker === 'function'
}

const HANDLE_DB = 'mlightcad.recentFiles.cad-viewer'
const HANDLE_STORE = 'handles'

export interface RecentFileRecord {
  id: string
  name: string
  kind: 'local' | 'url'
  openedAt: number
  url?: string
  size?: number
  lastModified?: number
}

/** Chromium file handle, or any object that can reread the same file. */
export interface RecentFileHandle {
  getFile: () => Promise<File>
  queryPermission?: (descriptor: {
    mode: 'read'
  }) => Promise<'granted' | 'denied' | 'prompt'>
  requestPermission?: (descriptor: {
    mode: 'read'
  }) => Promise<'granted' | 'denied' | 'prompt'>
}

const sessionFiles = new Map<string, File>()

export function holdSessionFile(id: string, file: File) {
  sessionFiles.set(id, file)
}

export function peekSessionFile(id: string): File | undefined {
  return sessionFiles.get(id)
}

export function dropSessionFile(id: string) {
  sessionFiles.delete(id)
}

export function clearSessionFiles() {
  sessionFiles.clear()
}

export function matchesLocal(
  record: RecentFileRecord,
  file: { name: string; size: number; lastModified: number }
) {
  return (
    record.kind === 'local' &&
    record.name === file.name &&
    record.size === file.size &&
    record.lastModified === file.lastModified
  )
}

export function upsertRecent(
  records: RecentFileRecord[],
  next: RecentFileRecord
): RecentFileRecord[] {
  return [next, ...records.filter(record => record.id !== next.id)].slice(
    0,
    MAX_RECENT_FILES
  )
}

export function removeRecent(
  records: RecentFileRecord[],
  id: string
): RecentFileRecord[] {
  return records.filter(record => record.id !== id)
}

function isRecord(value: unknown): value is RecentFileRecord {
  if (!value || typeof value !== 'object') return false
  const record = value as RecentFileRecord
  if (typeof record.id !== 'string' || record.id.length === 0) return false
  if (typeof record.name !== 'string' || record.name.length === 0) return false
  if (record.kind !== 'local' && record.kind !== 'url') return false
  if (
    typeof record.openedAt !== 'number' ||
    !Number.isFinite(record.openedAt)
  ) {
    return false
  }
  if (record.kind === 'url' && typeof record.url !== 'string') return false
  return true
}

export function readRecent(storage: Storage): RecentFileRecord[] {
  try {
    const raw = storage.getItem(RECENT_FILES_STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw) as unknown
    if (!Array.isArray(parsed)) return []
    return parsed
      .filter(isRecord)
      .sort((a, b) => b.openedAt - a.openedAt)
      .slice(0, MAX_RECENT_FILES)
  } catch {
    return []
  }
}

export function writeRecent(storage: Storage, records: RecentFileRecord[]) {
  storage.setItem(RECENT_FILES_STORAGE_KEY, JSON.stringify(records))
}

function openHandleDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(HANDLE_DB, 1)
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(HANDLE_STORE)) {
        request.result.createObjectStore(HANDLE_STORE)
      }
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

export async function saveHandle(id: string, handle: RecentFileHandle) {
  if (typeof indexedDB === 'undefined') return
  const db = await openHandleDb()
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(HANDLE_STORE, 'readwrite')
    tx.objectStore(HANDLE_STORE).put(handle, id)
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error)
  })
  db.close()
}

export async function deleteHandle(id: string) {
  if (typeof indexedDB === 'undefined') return
  const db = await openHandleDb()
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(HANDLE_STORE, 'readwrite')
    tx.objectStore(HANDLE_STORE).delete(id)
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error)
  })
  db.close()
}

export async function clearHandles() {
  if (typeof indexedDB === 'undefined') return
  const db = await openHandleDb()
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(HANDLE_STORE, 'readwrite')
    tx.objectStore(HANDLE_STORE).clear()
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error)
  })
  db.close()
}

async function allowRead(handle: RecentFileHandle) {
  const descriptor = { mode: 'read' as const }
  if (!handle.queryPermission && !handle.requestPermission) return true
  if (handle.queryPermission) {
    const current = await handle.queryPermission(descriptor)
    if (current === 'granted') return true
  }
  if (!handle.requestPermission) return false
  return (await handle.requestPermission(descriptor)) === 'granted'
}

export async function loadHandleFile(id: string): Promise<File | null> {
  if (typeof indexedDB === 'undefined') return null
  try {
    const db = await openHandleDb()
    const handle = await new Promise<RecentFileHandle | undefined>(
      (resolve, reject) => {
        const tx = db.transaction(HANDLE_STORE, 'readonly')
        const request = tx.objectStore(HANDLE_STORE).get(id)
        request.onsuccess = () =>
          resolve(request.result as RecentFileHandle | undefined)
        request.onerror = () => reject(request.error)
      }
    )
    db.close()
    if (!handle) return null
    if (!(await allowRead(handle))) return null
    return await handle.getFile()
  } catch {
    return null
  }
}
