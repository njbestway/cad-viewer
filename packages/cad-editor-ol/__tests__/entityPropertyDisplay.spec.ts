/**
 * Large-selection property palette helpers: the shared-property scan must
 * stay near-linear in the selection size (select-all on a big drawing), and
 * the mixed-width blanking must not copy vertex arrays until a value is
 * actually displayed.
 */
import type {
  AcDbEntityProperties,
  AcDbEntityPropertyGroup,
  AcDbEntityRuntimeProperty
} from '@mlightcad/data-model'

import {
  mlBlankMixedConstantWidth,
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

/** Color-like object: valueKey compares objects through String(). */
function color(name: string) {
  return { toString: () => name }
}

function general(layer: string, colorName = 'ByLayer') {
  return group('general', [
    prop('handle', 'string', 'h1', false),
    prop('color', 'color', color(colorName)),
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
    expect(names(result, 'general')).toEqual([
      'handle',
      'color',
      'layer',
      'linetype'
    ])
    expect(result.groups.find(g => g.groupName === 'geometry')).toBeUndefined()
  })

  it('drops properties whose value differs in any entity', () => {
    const list = [
      entity('Line', [general('0')]),
      entity('Line', [general('WALL')])
    ]
    expect(names(mlFindCommonProperties(list), 'general')).toEqual([
      'handle',
      'color',
      'linetype'
    ])
  })

  it('compares object values through their string form', () => {
    const list = [
      entity('Line', [general('0', 'red')]),
      entity('Line', [general('0', 'red')])
    ]
    expect(names(mlFindCommonProperties(list), 'general')).toContain('color')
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
      entity('Line', [general('0'), group('geometry', [prop('length', 'float', 5)])]),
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
          prop('linetype', 'linetype', 'ByLayer'),
          prop('color', 'color', color('ByLayer'))
        ])
      ]),
      entity('Line', [
        group('general', [
          prop('layer', 'string', '0'),
          prop('linetype', 'linetype', 'ByLayer', false),
          prop('color', 'color', color('ByLayer'))
        ])
      ])
    ]
    expect(names(mlFindCommonProperties(list), 'general')).toEqual(['color'])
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
    expect(names(result, 'general')).toEqual([
      'handle',
      'color',
      'layer',
      'linetype'
    ])
  })

  it('returns every non-array property for a single entity', () => {
    const list = [
      entity('Line', [
        general('0'),
        group('geometry', [
          prop('length', 'float', 5),
          prop('vertices', 'array', [])
        ])
      ])
    ]
    const result = mlFindCommonProperties(list)
    expect(names(result, 'geometry')).toEqual(['length'])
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
    expect(names(result, 'general')).toEqual([
      'handle',
      'color',
      'layer',
      'linetype'
    ])
    expect(result.groups.find(g => g.groupName === 'geometry')).toBeUndefined()
    // The old nested-find scan was O(entities x candidates x group scan);
    // a generous bound still catches an accidental quadratic regression.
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
        entity('Line', [general('0', 'red')]),
        entity('Line', [general('0', 'red')])
      ],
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
    expect(names(result!, 'general')).toEqual([
      'handle',
      'color',
      'layer',
      'linetype'
    ])
    expect(elapsed).toBeLessThan(3000)
  })
})

describe('mlBlankMixedConstantWidth', () => {
  function polyline(items: { startWidth?: number; endWidth?: number }[] | undefined) {
    const get = jest.fn(() => items)
    const baseGet = jest.fn(() => 0.5)
    const properties = entity('Polyline', [
      group('geometry', [
        {
          name: 'constantWidth',
          type: 'float',
          editable: true,
          accessor: { get: baseGet }
        } as unknown as AcDbEntityRuntimeProperty,
        {
          name: 'vertices',
          type: 'array',
          editable: true,
          accessor: { get }
        } as unknown as AcDbEntityRuntimeProperty
      ])
    ])
    return { properties, get, baseGet }
  }

  function widthOf(properties: AcDbEntityProperties) {
    return properties.groups[0].properties.find(
      p => p.name === 'constantWidth'
    )!.accessor.get()
  }

  it('does not read the vertex array while wrapping', () => {
    const { properties, get } = polyline([{ startWidth: 1, endWidth: 2 }])
    mlBlankMixedConstantWidth(properties)
    expect(get).not.toHaveBeenCalled()
  })

  it('returns undefined for tapered or differing widths', () => {
    const tapered = polyline([{ startWidth: 1, endWidth: 2 }])
    expect(widthOf(mlBlankMixedConstantWidth(tapered.properties))).toBeUndefined()
    const differing = polyline([
      { startWidth: 1, endWidth: 1 },
      { startWidth: 2, endWidth: 2 }
    ])
    expect(
      widthOf(mlBlankMixedConstantWidth(differing.properties))
    ).toBeUndefined()
  })

  it('keeps the stored value for uniform widths', () => {
    const { properties, baseGet } = polyline([
      { startWidth: 0.5, endWidth: 0.5 },
      { startWidth: 0.5, endWidth: 0.5 }
    ])
    expect(widthOf(mlBlankMixedConstantWidth(properties))).toBe(0.5)
    expect(baseGet).toHaveBeenCalled()
  })

  it('keeps the stored value when there are no vertices', () => {
    const empty = polyline([])
    expect(widthOf(mlBlankMixedConstantWidth(empty.properties))).toBe(0.5)
    const missing = polyline(undefined)
    expect(widthOf(mlBlankMixedConstantWidth(missing.properties))).toBe(0.5)
  })

  it('reflects width edits between reads (no stale cache)', () => {
    const items = [{ startWidth: 0.5, endWidth: 0.5 }]
    const { properties } = polyline(items)
    mlBlankMixedConstantWidth(properties)
    expect(widthOf(properties)).toBe(0.5)
    items[0].endWidth = 2
    expect(widthOf(properties)).toBeUndefined()
  })

  it('leaves entities without the width/vertices pair untouched', () => {
    const properties = entity('Line', [general('0')])
    expect(mlBlankMixedConstantWidth(properties)).toBe(properties)
  })
})