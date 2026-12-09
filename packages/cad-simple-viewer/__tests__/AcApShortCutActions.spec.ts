jest.mock('../src/app/AcApDocManager', () => ({
  AcApDocManager: {
    tryGetInstance: () => mockCurrentManager,
    get instance() {
      return mockCurrentManager
    }
  }
}))
jest.mock('../src/editor/global/eventBus', () => ({
  eventBus: {
    on: (_name: string, listener: () => void) =>
      mockUndoListeners.add(listener),
    off: (_name: string, listener: () => void) =>
      mockUndoListeners.delete(listener)
  }
}))
jest.mock('../src/command/markup/AcApMarkupHistory', () => ({
  getSessionUndo: () => mockSessionUndo,
  runMarkupEdit: (_view: unknown, _label: string, edit: () => void) => edit()
}))
jest.mock('../src/command/measure/AcApMeasurementHistory', () => ({
  runMeasurementEdit: (_view: unknown, _label: string, edit: () => void) =>
    edit()
}))
jest.mock('../src/command/markup/AcApMarkupStore', () => ({
  getMarkupStore: () => ({
    subscribe: (listener: () => void) => {
      const listeners = mockMarkupListeners
      listeners.add(listener)
      return () => listeners.delete(listener)
    }
  })
}))
jest.mock('../src/command/measure/AcApMeasurementStore', () => ({
  MEASUREMENT_LAYER: 'measurement',
  subscribeMeasurementSelection: (listener: () => void) => {
    mockMeasureListeners.add(listener)
    return () => mockMeasureListeners.delete(listener)
  }
}))

import {
  acapGetShortCutActionState,
  acapRunShortCutAction,
  acapSubscribeShortCutActionState
} from '../src/command/AcApShortCutToolbarDocBind'
import { AcEdOpenMode } from '../src/editor/view/AcEdOpenMode'

function createEvent() {
  const listeners = new Set<() => void>()
  return {
    addEventListener: (listener: () => void) => listeners.add(listener),
    removeEventListener: (listener: () => void) => listeners.delete(listener),
    emit: () => listeners.forEach(listener => listener()),
    listeners
  }
}

function createView() {
  const selected: { id: string; layer: string }[] = []
  return {
    selectionSet: {
      count: 0,
      events: {
        selectionAdded: createEvent(),
        selectionRemoved: createEvent()
      }
    },
    editor: {
      isActive: false,
      events: { commandWillStart: createEvent(), commandEnded: createEvent() }
    },
    htmlTransientManager: {
      selected,
      hasSelection: () => selected.length > 0,
      getSelectedGroups: () => [...selected],
      detach: jest.fn((id: string) => {
        const index = selected.findIndex(group => group.id === id)
        if (index < 0) return false
        selected.splice(index, 1)
        return true
      }),
      deleteSelected: jest.fn(() => {
        const hadSelection = selected.length > 0
        selected.length = 0
        return hadSelection
      })
    },
    isHtmlDirty: false
  }
}

function createManager() {
  return {
    curDocument: { database: {}, openMode: AcEdOpenMode.Write },
    curView: createView(),
    events: { documentActivated: createEvent() },
    lookupGlobalCmd: jest.fn(() => ({})),
    sendStringToExecute: jest.fn()
  }
}

let mockCurrentManager: ReturnType<typeof createManager> | undefined
const mockSessionUndo = {
  canUndo: jest.fn(() => false),
  canRedo: jest.fn(() => false)
}
const mockUndoListeners = new Set<() => void>()
let mockMarkupListeners = new Set<() => void>()
const mockMeasureListeners = new Set<() => void>()

describe('live shortcut actions', () => {
  beforeEach(() => {
    mockCurrentManager = createManager()
    mockMarkupListeners = new Set()
    mockSessionUndo.canUndo.mockReturnValue(false)
    mockSessionUndo.canRedo.mockReturnValue(false)
  })

  it('only enables and queues actions supported by the active document', () => {
    const manager = mockCurrentManager!
    expect(acapGetShortCutActionState()).toMatchObject({
      undo: false,
      redo: false,
      erase: false
    })
    expect(acapRunShortCutAction('erase')).toBe(false)
    manager.curView.selectionSet.count = 1
    mockSessionUndo.canUndo.mockReturnValue(true)
    expect(acapGetShortCutActionState()).toMatchObject({
      undo: true,
      redo: false,
      erase: true
    })
    expect(acapRunShortCutAction('undo')).toBe(true)
    expect(acapRunShortCutAction('redo')).toBe(false)
    expect(acapRunShortCutAction('erase')).toBe(true)
    expect(manager.sendStringToExecute.mock.calls).toEqual([
      ['undo'],
      ['erase']
    ])

    manager.curDocument.openMode = AcEdOpenMode.Read
    expect(acapGetShortCutActionState().erase).toBe(false)
    expect(acapRunShortCutAction('erase')).toBe(false)
    manager.curView.htmlTransientManager.selected.push({
      id: 'measurement',
      layer: 'measurement'
    })
    expect(acapGetShortCutActionState().erase).toBe(true)
    manager.curView.editor.isActive = true
    expect(acapGetShortCutActionState().erase).toBe(false)
    expect(acapRunShortCutAction('erase')).toBe(false)
  })

  it('removes selected overlays before CAD entities and reports the final state', () => {
    const manager = mockCurrentManager!
    const view = manager.curView
    view.selectionSet.count = 1
    view.htmlTransientManager.selected.push(
      { id: 'measure-1', layer: 'measurement' },
      { id: 'markup-1', layer: 'markup' }
    )
    const states: boolean[] = []
    const unsubscribe = acapSubscribeShortCutActionState(state =>
      states.push(state.erase)
    )
    expect(acapRunShortCutAction('erase')).toBe(true)
    expect(view.htmlTransientManager.detach).toHaveBeenCalledWith('measure-1')
    expect(view.htmlTransientManager.deleteSelected).toHaveBeenCalledTimes(1)
    expect(view.isHtmlDirty).toBe(true)
    expect(manager.sendStringToExecute).not.toHaveBeenCalled()
    expect(states[states.length - 1]).toBe(true)
    view.selectionSet.count = 0
    view.selectionSet.events.selectionRemoved.emit()
    expect(states[states.length - 1]).toBe(false)
    unsubscribe()
  })

  it('follows document, selection, history and command changes until unsubscribed', async () => {
    const manager = mockCurrentManager!
    const oldView = manager.curView
    const states: boolean[] = []
    const unsubscribe = acapSubscribeShortCutActionState(state =>
      states.push(state.erase)
    )
    oldView.selectionSet.count = 1
    oldView.selectionSet.events.selectionAdded.emit()
    expect(states[states.length - 1]).toBe(true)
    oldView.editor.isActive = true
    oldView.editor.events.commandWillStart.emit()
    await Promise.resolve()
    expect(states[states.length - 1]).toBe(false)

    const previousMarkupListeners = mockMarkupListeners
    mockMarkupListeners = new Set()
    manager.curView = createView()
    manager.events.documentActivated.emit()
    expect(oldView.selectionSet.events.selectionAdded.listeners.size).toBe(0)
    expect(previousMarkupListeners.size).toBe(0)
    manager.curView.htmlTransientManager.selected.push({
      id: 'markup-2',
      layer: 'markup'
    })
    mockMarkupListeners.forEach(listener => listener())
    await Promise.resolve()
    expect(states[states.length - 1]).toBe(true)
    mockMarkupListeners.forEach(listener => listener())
    manager.curView.htmlTransientManager.selected.pop()
    await Promise.resolve()
    expect(states[states.length - 1]).toBe(false)
    manager.curView.selectionSet.count = 1
    manager.curView.selectionSet.events.selectionAdded.emit()
    expect(states[states.length - 1]).toBe(true)
    mockSessionUndo.canUndo.mockReturnValue(true)
    mockUndoListeners.forEach(listener => listener())
    expect(acapGetShortCutActionState().undo).toBe(true)

    unsubscribe()
    const count = states.length
    manager.curView.selectionSet.events.selectionRemoved.emit()
    mockUndoListeners.forEach(listener => listener())
    expect(states).toHaveLength(count)
    expect(mockMarkupListeners.size).toBe(0)
    expect(mockMeasureListeners.size).toBe(0)
  })

  it('updates after measurement deselection is complete', async () => {
    const view = mockCurrentManager!.curView
    view.htmlTransientManager.selected.push({
      id: 'measurement',
      layer: 'measurement'
    })
    const states: boolean[] = []
    const unsubscribe = acapSubscribeShortCutActionState(state =>
      states.push(state.erase)
    )
    expect(states[states.length - 1]).toBe(true)
    mockMeasureListeners.forEach(listener => listener())
    view.htmlTransientManager.selected.pop()
    await Promise.resolve()
    expect(states[states.length - 1]).toBe(false)
    unsubscribe()
  })
})
