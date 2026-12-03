/**
 * The selection→properties pipeline must stay cheap while panels are hidden,
 * and a visible panel must not build one full property graph per selected
 * entity: select-all on a huge drawing froze the UI when every graph was
 * materialized up front.
 */
jest.mock('@mlightcad/cad-simple-viewer', () => ({
  AcApDocManager: { instance: {} as Record<string, unknown> },
  AcApLayerService: { isEntityOnLockedLayer: jest.fn(() => false) },
  AcEdOpenMode: { Write: 1, Read: 0 }
}))
jest.mock('../src/composable/useDocument', () => ({
  useDocument: () => ({ openMode: { value: 1 } })
}))
jest.mock('../src/composable/useLayers', () => ({
  useLayers: () => ({ layers: [] })
}))
jest.mock('../src/composable/useSelectionSet', () => {
  const state = { selectionSet: { value: new Set(['a', 'b']) } }
  return { useSelectionSet: () => state, __selectionState: state }
})

import { AcApDocManager } from '@mlightcad/cad-simple-viewer'
import { ref } from 'vue'

import { useEntityPropertiesPanel } from '../src/composable/useEntityPropertiesPanel'

function setupDoc() {
  const getEntityById = jest.fn((id: string) => ({
    objectId: id,
    type: 'Line',
    properties: {
      type: 'Line',
      groups: [
        {
          groupName: 'general',
          properties: [
            {
              name: 'layer',
              type: 'layer',
              editable: true,
              accessor: { get: () => '0' }
            }
          ]
        }
      ]
    }
  }))
  const listener = {
    addEventListener: jest.fn(),
    removeEventListener: jest.fn()
  }
  const instance = AcApDocManager.instance as unknown as Record<string, unknown>
  instance.curDocument = {
    database: {
      tables: { blockTable: { getEntityById } },
      events: {
        entityModified: listener,
        entityErased: listener,
        layerAppended: listener,
        layerModified: listener
      }
    }
  }
  instance.events = { documentActivated: listener }
  return { getEntityById }
}

describe('useEntityPropertiesPanel visibility gate', () => {
  it('does not read the selection while the panel is disabled', () => {
    const { getEntityById } = setupDoc()
    const enabled = ref(false)
    const panel = useEntityPropertiesPanel({ enabled })

    expect(panel.entityCount.value).toBe(0)
    expect(panel.entityLabels.value).toEqual([])
    expect(getEntityById).not.toHaveBeenCalled()

    enabled.value = true
    expect(panel.entityCount.value).toBe(2)
    expect(panel.entityLabels.value).toEqual(['Line(a)', 'Line(b)'])
    expect(getEntityById).toHaveBeenCalledTimes(2)

    enabled.value = false
    expect(panel.entityCount.value).toBe(0)
  })

  it('builds the rows when no gate is supplied (palette tab binding)', () => {
    setupDoc()
    const panel = useEntityPropertiesPanel()
    expect(panel.entityCount.value).toBe(2)
  })
})

describe('useEntityPropertiesPanel on-demand graphs', () => {
  it('builds a full graph only for the requested entity', () => {
    const { getEntityById } = setupDoc()
    const panel = useEntityPropertiesPanel()
    expect(panel.entityCount.value).toBe(2)
    // The cheap selection pass must not build any property graph.
    expect(getEntityById).toHaveBeenCalledTimes(2)

    const graph = panel.buildEntityProperties(1)
    expect(graph?.type).toBe('Line')
    expect(getEntityById).toHaveBeenCalledTimes(3)
    expect(panel.buildEntityProperties(9)).toBeNull()
  })

  it('folds the shared view one graph at a time', () => {
    const { getEntityById } = setupDoc()
    const panel = useEntityPropertiesPanel()
    const common = panel.commonProperties.value
    expect(common?.type).toBe('Line')
    expect(common?.groups[0].properties.map(p => p.name)).toEqual(['layer'])
    // Cheap pass (2 lookups) + fold pass (2 lookups), nothing retained.
    expect(getEntityById).toHaveBeenCalledTimes(4)
  })

  it('skips the shared fold for a single-entity selection', () => {
    const { getEntityById } = setupDoc()
    const { __selectionState } = jest.requireMock(
      '../src/composable/useSelectionSet'
    ) as { __selectionState: { selectionSet: { value: Set<string> } } }
    __selectionState.selectionSet.value = new Set(['a'])
    try {
      const panel = useEntityPropertiesPanel()
      expect(panel.entityCount.value).toBe(1)
      getEntityById.mockClear()
      expect(panel.commonProperties.value).toBeNull()
      expect(getEntityById).not.toHaveBeenCalled()
    } finally {
      __selectionState.selectionSet.value = new Set(['a', 'b'])
    }
  })
})