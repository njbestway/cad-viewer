import { AcApDocManager } from '@mlightcad/cad-simple-viewer'
import { AcDbDatabase, AcDbSortentsTable } from '@mlightcad/data-model'

import {
  applyDrawOrder,
  getDrawOrder,
  installDrawOrderSync,
  rebuildDrawOrder,
  reorderDrawOrder
} from '../src/composable/useDrawOrder'

// Only rebuildDrawOrder touches the doc manager; stub it so the ordering
// helpers stay testable without the heavy cad-simple-viewer runtime graph.
jest.mock('@mlightcad/cad-simple-viewer', () => ({
  AcApDocManager: { instance: {} as Record<string, unknown> }
}))

interface FakeEventManager {
  listeners: ((args: { key: string }) => void)[]
  addEventListener: (fn: (args: { key: string }) => void) => void
}

function makeEventManager(): FakeEventManager {
  const manager: FakeEventManager = {
    listeners: [],
    addEventListener: fn => manager.listeners.push(fn)
  }
  return manager
}

/** Minimal database stand-in: model space ids plus a sortents dictionary. */
function makeDb(liveIds: string[], table?: AcDbSortentsTable) {
  const entities = liveIds.map(id => ({ objectId: id }))
  const db = {
    tables: {
      blockTable: {
        modelSpace: {
          objectId: 'MS',
          newIterator: () => entities[Symbol.iterator]()
        }
      }
    },
    objects: {
      sortentsTable: {
        getAt: jest.fn(() => table),
        setAt: jest.fn()
      }
    },
    events: {
      dictObjetSet: makeEventManager(),
      dictObjectErased: makeEventManager()
    }
  }
  return db
}

/** The ordering helpers take AcDbDatabase; the fake is structurally compatible. */
function asDb(db: ReturnType<typeof makeDb>): AcDbDatabase {
  return db as unknown as AcDbDatabase
}

function makeView() {
  return { removeEntity: jest.fn(), addEntity: jest.fn() }
}

describe('getDrawOrder', () => {
  it('falls back to creation order without a persisted table', () => {
    const db = makeDb(['a', 'b', 'c'])
    expect(getDrawOrder(asDb(db))).toEqual(['a', 'b', 'c'])
  })

  it('uses the persisted order, drops erased ids and appends new entities', () => {
    const table = new AcDbSortentsTable()
    // 'x' was erased since the reorder; 'd' was created after it.
    table.entityIds = ['c', 'x', 'a', 'b']
    const db = makeDb(['a', 'b', 'c', 'd'], table)
    expect(getDrawOrder(asDb(db))).toEqual(['c', 'a', 'b', 'd'])
  })
})

describe('reorderDrawOrder', () => {
  const order = ['a', 'b', 'c', 'd']

  it('moves the selection to the front, keeping its relative order', () => {
    expect(reorderDrawOrder(order, ['c', 'a'], 'front')).toEqual([
      'b',
      'd',
      'a',
      'c'
    ])
  })

  it('moves the selection to the back', () => {
    expect(reorderDrawOrder(order, ['c', 'a'], 'back')).toEqual([
      'a',
      'c',
      'b',
      'd'
    ])
  })

  it('places the selection immediately above the reference', () => {
    expect(reorderDrawOrder(order, ['d'], 'above', 'b')).toEqual([
      'a',
      'b',
      'd',
      'c'
    ])
  })

  it('places the selection immediately under the reference', () => {
    expect(reorderDrawOrder(order, ['d'], 'under', 'b')).toEqual([
      'a',
      'd',
      'b',
      'c'
    ])
  })

  it('falls back to front/back when the reference is missing', () => {
    expect(reorderDrawOrder(order, ['a'], 'above', 'zz')).toEqual([
      'b',
      'c',
      'd',
      'a'
    ])
    expect(reorderDrawOrder(order, ['d'], 'under')).toEqual([
      'd',
      'a',
      'b',
      'c'
    ])
  })

  it('ignores selected ids that are not in the order', () => {
    expect(reorderDrawOrder(order, ['zz'], 'front')).toEqual(order)
  })
})

describe('applyDrawOrder', () => {
  it('persists the reordered ids under the model-space key', () => {
    const db = makeDb(['a', 'b', 'c'])
    const result = applyDrawOrder(asDb(db), ['a'], 'front')
    expect(result).toEqual(['b', 'c', 'a'])
    expect(db.objects.sortentsTable.setAt).toHaveBeenCalledTimes(1)
    const [key, table] = db.objects.sortentsTable.setAt.mock.calls[0]
    expect(key).toBe('MS')
    expect(table).toBeInstanceOf(AcDbSortentsTable)
    expect(table.entityIds).toEqual(['b', 'c', 'a'])
  })
})

describe('rebuildDrawOrder', () => {
  it('removes every entity then re-adds them in persisted order', () => {
    const table = new AcDbSortentsTable()
    table.entityIds = ['c', 'a', 'b']
    const db = makeDb(['a', 'b', 'c'], table)
    const view = makeView()
    ;(AcApDocManager.instance as unknown as Record<string, unknown>).curView =
      view
    rebuildDrawOrder(asDb(db))
    expect(view.removeEntity).toHaveBeenCalledTimes(1)
    expect(view.removeEntity.mock.calls[0][0]).toHaveLength(3)
    expect(view.addEntity).toHaveBeenCalledTimes(1)
    const added = view.addEntity.mock.calls[0][0] as { objectId: string }[]
    expect(added.map(entity => entity.objectId)).toEqual(['c', 'a', 'b'])
  })

  it('does nothing for an empty model space', () => {
    const db = makeDb([])
    const view = makeView()
    ;(AcApDocManager.instance as unknown as Record<string, unknown>).curView =
      view
    rebuildDrawOrder(asDb(db))
    expect(view.removeEntity).not.toHaveBeenCalled()
    expect(view.addEntity).not.toHaveBeenCalled()
  })
})

describe('installDrawOrderSync', () => {
  it('subscribes once per database and coalesces rebuilds', async () => {
    const db = makeDb(['a', 'b'])
    const view = makeView()
    ;(AcApDocManager.instance as unknown as Record<string, unknown>).curView =
      view
    installDrawOrderSync(asDb(db))
    installDrawOrderSync(asDb(db))
    expect(db.events.dictObjetSet.listeners).toHaveLength(1)
    expect(db.events.dictObjectErased.listeners).toHaveLength(1)

    const handler = db.events.dictObjetSet.listeners[0]
    // Other dictionary keys must not trigger a rebuild.
    handler({ key: 'OTHER' })
    await Promise.resolve()
    expect(view.addEntity).not.toHaveBeenCalled()

    // Two notifications in one batch coalesce into a single rebuild.
    handler({ key: 'MS' })
    handler({ key: 'MS' })
    await Promise.resolve()
    await Promise.resolve()
    expect(view.addEntity).toHaveBeenCalledTimes(1)
  })
})