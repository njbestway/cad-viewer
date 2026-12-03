/**
 * SELECTALL (AutoCAD Ctrl+A) replaces the current selection with every
 * selectable entity in the active layout and reports the found count.
 */
const mockShowMessage = jest.fn()

jest.mock('../src/editor', () => ({
  AcEdCommand: class {
    showMessage = mockShowMessage
  }
}))

jest.mock('../src/i18n', () => ({
  AcApI18n: {
    t: (key: string) =>
      key === 'main.inputManager.selection.found' ? '{count} found' : key
  }
}))

import type { AcApContext } from '../src/app/index'
import { AcApSelectAllCmd } from '../src/command/AcApSelectAllCmd'

function createMockView(ids: string[], entitySelectionEnabled = true) {
  const selectionSet = { count: 0 }
  return {
    entitySelectionEnabled,
    selectionSet,
    collectAllSelectionIds: jest.fn(() => ids),
    applySelection: jest.fn((picked: string[]) => {
      selectionSet.count = picked.length
    }),
    htmlTransientManager: { deselectAll: jest.fn() }
  }
}

function contextOf(view: ReturnType<typeof createMockView>): AcApContext {
  return { view } as unknown as AcApContext
}

describe('AcApSelectAllCmd', () => {
  beforeEach(() => {
    mockShowMessage.mockClear()
  })

  it('replaces the selection with every selectable entity', async () => {
    const view = createMockView(['a', 'b', 'c'])

    await new AcApSelectAllCmd().execute(contextOf(view))

    expect(view.collectAllSelectionIds).toHaveBeenCalledTimes(1)
    expect(view.applySelection).toHaveBeenCalledWith(['a', 'b', 'c'], 'replace')
    expect(view.htmlTransientManager.deselectAll).toHaveBeenCalledTimes(1)
    expect(mockShowMessage).toHaveBeenCalledWith('3 found')
  })

  it('clears the selection on an empty drawing', async () => {
    const view = createMockView([])

    await new AcApSelectAllCmd().execute(contextOf(view))

    expect(view.applySelection).toHaveBeenCalledWith([], 'replace')
    expect(mockShowMessage).toHaveBeenCalledWith('0 found')
  })

  it('does nothing while entity selection is disabled', async () => {
    const view = createMockView(['a'], false)

    await new AcApSelectAllCmd().execute(contextOf(view))

    expect(view.collectAllSelectionIds).not.toHaveBeenCalled()
    expect(view.applySelection).not.toHaveBeenCalled()
    expect(mockShowMessage).not.toHaveBeenCalled()
  })
})