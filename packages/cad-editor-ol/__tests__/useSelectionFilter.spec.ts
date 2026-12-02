import { AcApDocManager } from '@mlightcad/cad-simple-viewer'
import {
  AcDbCircle,
  AcDbEntity,
  AcDbLine,
  AcGePoint3d
} from '@mlightcad/data-model'

import {
  applySelectionFilter,
  getFilterMatchedCount,
  getFilterSourceCount,
  matchFilterIds,
  type MlFilterCriteria
} from '../src/composable/useSelectionFilter'

// Real predicate engine from its leaf module; stub the doc manager so the
// FILTER helpers run without the heavy cad-simple-viewer runtime graph.
jest.mock('@mlightcad/cad-simple-viewer', () => ({
  AcEdSelectionFilter: jest.requireActual(
    '../../cad-simple-viewer/src/editor/input/AcEdSelectionFilter'
  ).AcEdSelectionFilter,
  AcApDocManager: { instance: {} as Record<string, unknown> }
}))

const p = (x: number, y: number) => new AcGePoint3d(x, y, 0)

function line(id: string, layer: string) {
  const entity = new AcDbLine(p(0, 0), p(1, 0))
  entity.objectId = id
  entity.layer = layer
  return entity
}

function circle(id: string, layer: string) {
  const entity = new AcDbCircle(p(0, 0), 1)
  entity.objectId = id
  entity.layer = layer
  return entity
}

/** Minimal selection set backed by a Set, matching the runtime surface. */
function makeSelectionSet(initial: string[] = []) {
  const ids = new Set(initial)
  return {
    get ids() {
      return [...ids]
    },
    has: (id: string) => ids.has(id),
    add: (list: string[]) => list.forEach(id => ids.add(id)),
    delete: (list: string[]) => list.forEach(id => ids.delete(id)),
    clear: () => ids.clear()
  }
}

/** Wire a fake document + view into the stubbed doc manager. */
function setupDoc(entities: AcDbEntity[], selected: string[] = []) {
  const byId = new Map(entities.map(entity => [entity.objectId, entity]))
  const selectionSet = makeSelectionSet(selected)
  const instance = AcApDocManager.instance as unknown as Record<string, unknown>
  instance.curDocument = {
    database: {
      tables: {
        blockTable: {
          getEntityById: (id: string) => byId.get(id),
          modelSpace: {
            newIterator: () => entities[Symbol.iterator]()
          }
        }
      }
    }
  }
  instance.curView = { selectionSet }
  return selectionSet
}

function criteria(
  conditions: MlFilterCriteria['conditions'],
  combinator: MlFilterCriteria['combinator'] = 'and',
  selectionMode: MlFilterCriteria['selectionMode'] = 'set',
  applyTo: MlFilterCriteria['applyTo'] = 'entireDrawing'
): MlFilterCriteria {
  return { applyTo, combinator, conditions, selectionMode }
}

describe('matchFilterIds', () => {
  it('returns nothing when every condition value is blank', () => {
    setupDoc([line('a', '0')])
    const result = matchFilterIds(
      criteria([{ property: 'layer', operator: 'equals', value: '  ' }])
    )
    expect(result).toEqual([])
  })

  it('AND requires every condition to match', () => {
    setupDoc([line('a', '0'), line('b', '1'), circle('c', '0')])
    const result = matchFilterIds(
      criteria([
        { property: 'layer', operator: 'equals', value: '0' },
        { property: 'objectType', operator: 'equals', value: 'Line' }
      ])
    )
    expect(result).toEqual(['a'])
  })

  it('OR accepts any condition', () => {
    setupDoc([line('a', '0'), line('b', '1'), circle('c', '2')])
    const result = matchFilterIds(
      criteria(
        [
          { property: 'layer', operator: 'equals', value: '1' },
          { property: 'layer', operator: 'equals', value: '2' }
        ],
        'or'
      )
    )
    expect(result).toEqual(['b', 'c'])
  })

  it('ignores blank rows but keeps usable ones', () => {
    setupDoc([line('a', '0'), line('b', '1')])
    const result = matchFilterIds(
      criteria([
        { property: 'layer', operator: 'equals', value: '' },
        { property: 'layer', operator: 'equals', value: '1' }
      ])
    )
    expect(result).toEqual(['b'])
  })
})

describe('counts', () => {
  it('reports source and matched counts for the preview', () => {
    setupDoc([line('a', '0'), line('b', '1'), circle('c', '0')])
    const c = criteria([{ property: 'layer', operator: 'equals', value: '0' }])
    expect(getFilterSourceCount('entireDrawing')).toBe(3)
    expect(getFilterMatchedCount(c)).toBe(2)
  })
})

describe('applySelectionFilter', () => {
  it('set replaces the selection with matches', () => {
    const set = setupDoc([line('a', '0'), line('b', '1')], ['b'])
    const result = applySelectionFilter(
      criteria([{ property: 'layer', operator: 'equals', value: '0' }])
    )
    expect(result.matchedIds).toEqual(['a'])
    expect(set.ids).toEqual(['a'])
  })

  it('add appends only matches not already selected', () => {
    const set = setupDoc([line('a', '0'), line('b', '0')], ['a'])
    applySelectionFilter(
      criteria(
        [{ property: 'layer', operator: 'equals', value: '0' }],
        'and',
        'add'
      )
    )
    expect(set.ids.sort()).toEqual(['a', 'b'])
  })

  it('remove drops only matches that are currently selected', () => {
    const set = setupDoc([line('a', '0'), line('b', '1')], ['a', 'b'])
    applySelectionFilter(
      criteria(
        [{ property: 'layer', operator: 'equals', value: '0' }],
        'and',
        'remove'
      )
    )
    expect(set.ids).toEqual(['b'])
  })

  it('currentSelection scopes the source to the selection set', () => {
    setupDoc([line('a', '0'), line('b', '0')], ['a'])
    const result = applySelectionFilter(
      criteria(
        [{ property: 'layer', operator: 'equals', value: '0' }],
        'and',
        'set',
        'currentSelection'
      )
    )
    expect(result.sourceCount).toBe(1)
    expect(result.matchedIds).toEqual(['a'])
  })
})