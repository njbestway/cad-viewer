/**
 * The selection→properties pipeline is heavy (one property graph per selected
 * entity). Panels that are not visible must keep it idle so select-all on a
 * huge drawing does not freeze the UI while every panel is closed.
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
jest.mock('../src/composable/useSelectionSet', () => ({
  useSelectionSet: () => ({ selectionSet: { value: new Set(['a', 'b']) } })
}))

import { AcApDocManager } from '@mlightcad/cad-simple-viewer'
import { ref } from 'vue'

import { useEntityPropertiesPanel } from '../src/composable/useEntityPropertiesPanel'

function setupDoc() {
  const getEntityById = jest.fn((id: string) => ({
    objectId: id,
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

    expect(panel.properties.value).toEqual([])
    expect(panel.propertyEntityLocked.value).toEqual([])
    expect(getEntityById).not.toHaveBeenCalled()

    enabled.value = true
    expect(panel.properties.value).toHaveLength(2)
    expect(getEntityById).toHaveBeenCalledTimes(2)

    enabled.value = false
    expect(panel.properties.value).toEqual([])
  })

  it('builds the list when no gate is supplied (palette tab binding)', () => {
    setupDoc()
    const panel = useEntityPropertiesPanel()
    expect(panel.properties.value).toHaveLength(2)
  })
})