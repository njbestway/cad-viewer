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

import { mlFindCommonProperties } from '../src/component/palette/entityPropertyDisplay'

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