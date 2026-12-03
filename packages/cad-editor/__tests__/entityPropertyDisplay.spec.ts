/**
 * The shared-property scan behind the Properties palette must stay
 * near-linear in the selection size: select-all on a big drawing feeds tens
 * of thousands of entities into it.
 */
import type {
  AcDbEntityProperties,
  AcDbEntityPropertyGroup,
  AcDbEntityRuntimeProperty
} from '@mlightcad/data-model'

import {
  mlFindCommonProperties,
  mlFoldCommonProperties
} from '../src/component/palette/entityPropertyDisplay'

function prop(
  name: string,
  type: string,
  value: unknown,
  editable = true
): AcDbEntityRuntimeProperty {
  return {
    name,
    type,
    editable,
    accessor: { get: () => value }
  } as unknown as AcDbEntityRuntimeProperty
}

function group(
  groupName: string,
  properties: AcDbEntityRuntimeProperty[]
): AcDbEntityPropertyGroup {
  return { groupName, properties }
}

function entity(
  type: string,
  groups: AcDbEntityPropertyGroup[]
): AcDbEntityProperties {
  return { type, groups }
}

function general(layer: string) {
  return group('general', [
    prop('handle', 'string', 'h1', false),
    prop('layer', 'layer', layer),
    prop('linetype', 'linetype', 'ByLayer')
  ])
}

function names(result: AcDbEntityProperties, groupName: string) {
  return (
    result.groups
      .find(g => g.groupName === groupName)
      ?.properties.map(p => p.name) ?? []
  )
}

describe('mlFindCommonProperties', () => {
  it('keeps general values shared by heterogeneous entities', () => {
    const list = [
      entity('Line', [
        general('0'),
        group('geometry', [prop('length', 'float', 5)])
      ]),
      entity('Circle', [
        general('0'),
        group('geometry', [prop('radius', 'float', 3)])
      ])
    ]
    const result = mlFindCommonProperties(list)
    expect(result.type).toBe('Line')
    expect(names(result, 'general')).toEqual(['handle', 'layer', 'linetype'])
    expect(result.groups.find(g => g.groupName === 'geometry')).toBeUndefined()
  })

  it('drops properties whose value differs in any entity', () => {
    const list = [entity('Line', [general('0')]), entity('Line', [general('WALL')])]
    expect(names(mlFindCommonProperties(list), 'general')).toEqual([
      'handle',
      'linetype'
    ])
  })

  it('excludes array properties even when every entity has them', () => {
    const vertices = prop('vertices', 'array', [])
    const list = [
      entity('Polyline', [group('geometry', [vertices])]),
      entity('Polyline', [group('geometry', [vertices])])
    ]
    expect(mlFindCommonProperties(list).groups).toEqual([])
  })

  it('drops properties missing from a later entity', () => {
    const list = [
      entity('Line', [
        general('0'),
        group('geometry', [prop('length', 'float', 5)])
      ]),
      entity('Line', [general('0')])
    ]
    expect(mlFindCommonProperties(list).groups.map(g => g.groupName)).toEqual([
      'general'
    ])
  })

  it('drops properties with mismatched type or editability', () => {
    const list = [
      entity('Line', [
        group('general', [
          prop('layer', 'layer', '0'),
          prop('linetype', 'linetype', 'ByLayer')
        ])
      ]),
      entity('Line', [
        group('general', [
          prop('layer', 'string', '0'),
          prop('linetype', 'linetype', 'ByLayer', false)
        ])
      ])
    ]
    expect(mlFindCommonProperties(list).groups).toEqual([])
  })

  it('preserves the first entity group and property order', () => {
    const list = [
      entity('Line', [
        group('geometry', [prop('length', 'float', 5)]),
        general('0')
      ]),
      entity('Line', [
        general('0'),
        group('geometry', [prop('length', 'float', 5)])
      ])
    ]
    const result = mlFindCommonProperties(list)
    expect(result.groups.map(g => g.groupName)).toEqual(['geometry', 'general'])
    expect(names(result, 'general')).toEqual(['handle', 'layer', 'linetype'])
  })

  it('stays correct and fast on a 50k-entity selection', () => {
    const list: AcDbEntityProperties[] = []
    for (let i = 0; i < 50000; i++) {
      list.push(
        entity('Line', [
          general('0'),
          group('geometry', [prop('length', 'float', i)])
        ])
      )
    }
    const started = Date.now()
    const result = mlFindCommonProperties(list)
    const elapsed = Date.now() - started
    expect(names(result, 'general')).toEqual(['handle', 'layer', 'linetype'])
    expect(result.groups.find(g => g.groupName === 'geometry')).toBeUndefined()
    expect(elapsed).toBeLessThan(3000)
  })
})

describe('mlFoldCommonProperties', () => {
  /** Counts how many graphs the fold actually consumes. */
  function counted(list: AcDbEntityProperties[]) {
    const state = { consumed: 0 }
    function* graphs() {
      for (const graph of list) {
        state.consumed++
        yield graph
      }
    }
    return { graphs: graphs(), state }
  }

  it('returns null for an empty iterable', () => {
    expect(mlFoldCommonProperties([])).toBeNull()
  })

  it('matches the batch scan on heterogeneous selections', () => {
    const cases: AcDbEntityProperties[][] = [
      [entity('Line', [general('0')])],
      [
        entity('Line', [general('0'), group('geometry', [prop('length', 'float', 5)])]),
        entity('Circle', [general('0'), group('geometry', [prop('radius', 'float', 3)])])
      ],
      [entity('Line', [general('0')]), entity('Line', [general('WALL')])],
      [
        entity('Line', [general('0'), group('geometry', [prop('length', 'float', 5)])]),
        entity('Line', [general('0')])
      ],
      [
        entity('Polyline', [group('geometry', [prop('vertices', 'array', [])])]),
        entity('Polyline', [group('geometry', [prop('vertices', 'array', [])])])
      ]
    ]
    for (const list of cases) {
      expect(mlFoldCommonProperties(list)).toEqual(mlFindCommonProperties(list))
    }
  })

  it('abandons the iterable as soon as nothing is shared', () => {
    const list: AcDbEntityProperties[] = []
    for (let i = 0; i < 50000; i++) {
      list.push(
        i === 0
          ? entity('Line', [general('0')])
          : entity('Circle', [group('other', [prop('x', 'int', i)])])
      )
    }
    const { graphs, state } = counted(list)
    const result = mlFoldCommonProperties(graphs)
    expect(result?.groups).toEqual([])
    // First graph seeds candidates, second clears them; the remaining
    // 49,998 graphs must never be built/consumed.
    expect(state.consumed).toBe(2)
  })

  it('folds a uniform 50k selection in one streaming pass', () => {
    const list: AcDbEntityProperties[] = []
    for (let i = 0; i < 50000; i++) {
      list.push(entity('Line', [general('0')]))
    }
    const { graphs, state } = counted(list)
    const started = Date.now()
    const result = mlFoldCommonProperties(graphs)
    const elapsed = Date.now() - started
    expect(state.consumed).toBe(50000)
    expect(names(result!, 'general')).toEqual(['handle', 'layer', 'linetype'])
    expect(elapsed).toBeLessThan(3000)
  })
})