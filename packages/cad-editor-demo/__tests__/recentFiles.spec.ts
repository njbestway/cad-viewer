import {
  dropSessionFile,
  holdSessionFile,
  isFileSystemAccessSupported,
  matchesLocal,
  MAX_RECENT_FILES,
  peekSessionFile,
  readRecent,
  RECENT_FILES_STORAGE_KEY,
  type RecentFileRecord,
  removeRecent,
  upsertRecent,
  writeRecent
} from '../src/landing/recentFiles'

function memoryStorage(): Storage {
  const data = new Map<string, string>()
  return {
    get length() {
      return data.size
    },
    clear() {
      data.clear()
    },
    getItem(key: string) {
      return data.get(key) ?? null
    },
    key(index: number) {
      return [...data.keys()][index] ?? null
    },
    removeItem(key: string) {
      data.delete(key)
    },
    setItem(key: string, value: string) {
      data.set(key, value)
    }
  }
}

function localRecord(id: string, openedAt: number): RecentFileRecord {
  return {
    id,
    name: `${id}.dwg`,
    kind: 'local',
    openedAt,
    size: openedAt,
    lastModified: openedAt
  }
}

describe('recent files', () => {
  test('moves a repeated id to the front and caps the list', () => {
    let records = [localRecord('a', 1), localRecord('b', 2)]
    records = upsertRecent(records, localRecord('a', 3))
    expect(records.map(record => record.id)).toEqual(['a', 'b'])
    expect(records[0]?.openedAt).toBe(3)

    for (let index = 0; index < 20; index += 1) {
      records = upsertRecent(records, localRecord(String(index), index + 10))
    }
    expect(records).toHaveLength(MAX_RECENT_FILES)
    expect(records[0]?.id).toBe('19')
  })

  test('round-trips storage and drops malformed entries', () => {
    const storage = memoryStorage()
    const records = [localRecord('drawing', 5)]
    writeRecent(storage, records)
    expect(readRecent(storage)).toEqual(records)

    storage.setItem(RECENT_FILES_STORAGE_KEY, '{')
    expect(readRecent(storage)).toEqual([])

    storage.setItem(
      RECENT_FILES_STORAGE_KEY,
      JSON.stringify([
        { id: 1 },
        { id: 'url', name: 'a.dxf', kind: 'url', openedAt: 2 },
        localRecord('ok', 4),
        localRecord('older', 1)
      ])
    )
    expect(readRecent(storage).map(record => record.id)).toEqual([
      'ok',
      'older'
    ])
  })

  test('matches a local file by name, size, and modified time', () => {
    const record = localRecord('part', 8)
    expect(
      matchesLocal(record, { name: 'part.dwg', size: 8, lastModified: 8 })
    ).toBe(true)
    expect(
      matchesLocal(record, { name: 'part.dwg', size: 9, lastModified: 8 })
    ).toBe(false)
    expect(removeRecent([record], 'part')).toEqual([])
  })

  test('keeps a session file until it is dropped', () => {
    const file = new File(['abc'], 'a.dwg')
    holdSessionFile('session', file)
    expect(peekSessionFile('session')).toBe(file)
    dropSessionFile('session')
    expect(peekSessionFile('session')).toBeUndefined()
  })

  test('detects File System Access support from showOpenFilePicker', () => {
    expect(
      isFileSystemAccessSupported(
        {} as Window & { showOpenFilePicker?: unknown }
      )
    ).toBe(false)
    expect(
      isFileSystemAccessSupported({
        showOpenFilePicker: async () => []
      } as Window & { showOpenFilePicker?: unknown })
    ).toBe(true)
  })
})
