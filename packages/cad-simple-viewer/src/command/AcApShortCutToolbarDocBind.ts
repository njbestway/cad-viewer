/**
 * Shares live-viewer shortcut actions with the toolbar and external hosts.
 *
 * @module AcApShortCutToolbarDocBind
 * @packageDocumentation
 */

import { AcApDocManager } from '../app/AcApDocManager.js'
import { eventBus } from '../editor/global/eventBus.js'
import type { AcEdBaseView } from '../editor/view/AcEdBaseView.js'
import { AcEdOpenMode } from '../editor/view/AcEdOpenMode.js'
import type {
  AcUiShortCutToolbar,
  AcUiShortCutToolbarActionState
} from '../ui/AcUiShortCutToolbar.js'
import { getSessionUndo, runMarkupEdit } from './markup/AcApMarkupHistory.js'
import { getMarkupStore } from './markup/AcApMarkupStore.js'
import { runMeasurementEdit } from './measure/AcApMeasurementHistory.js'
import {
  MEASUREMENT_LAYER,
  subscribeMeasurementSelection
} from './measure/AcApMeasurementStore.js'

/** Actions shared by the live shortcut toolbar and host-provided controls. */
export type AcApShortCutAction = 'undo' | 'redo' | 'erase'

const actionStateListeners = new Set<() => void>()

/** Returns the current live shortcut state without requiring the native bar. */
export function acapGetShortCutActionState(): AcUiShortCutToolbarActionState {
  const dm = AcApDocManager.tryGetInstance()
  if (!dm) {
    return {
      undo: false,
      redo: false,
      erase: false,
      copy: false,
      cut: false,
      paste: false,
      showClipboard: false
    }
  }
  const doc = dm.curDocument
  const view = dm.curView
  const db = doc?.database
  const isWriteMode = (doc?.openMode ?? AcEdOpenMode.Read) >= AcEdOpenMode.Write
  const canUndo = db != null ? getSessionUndo().canUndo(db) : false
  const canRedo = db != null ? getSessionUndo().canRedo(db) : false
  const hasEntitySelection = Boolean(view && view.selectionSet.count > 0)
  const canErase = Boolean(
    view &&
    !view.editor.isActive &&
    (view.htmlTransientManager.hasSelection() ||
      (isWriteMode && hasEntitySelection))
  )
  return {
    undo: canUndo,
    redo: canRedo,
    erase: canErase,
    copy: hasEntitySelection,
    cut: hasEntitySelection,
    paste: db != null,
    showClipboard: isWriteMode
  }
}

/**
 * Runs the same action as the live shortcut toolbar.
 *
 * Erase prefers selected measurement/markup overlays. When any overlay is
 * selected, only those overlays are removed and CAD entity erase is not
 * queued in the same call — invoke erase again after overlays are cleared if
 * entities remain selected. Undo, redo and CAD erase are queued as normal
 * commands.
 *
 * @returns False when the action is currently unavailable; true when run or
 * queued. A queued command may still be rejected by the editor.
 */
export function acapRunShortCutAction(action: AcApShortCutAction): boolean {
  const dm = AcApDocManager.tryGetInstance()
  if (!dm || !acapGetShortCutActionState()[action]) return false

  if (action !== 'erase') {
    dm.sendStringToExecute(action)
    return true
  }

  const view = dm.curView
  if (view && !view.editor.isActive) {
    let removed = false
    const ht = view.htmlTransientManager
    if (ht.hasSelection()) {
      const selected = ht.getSelectedGroups()
      const measurements = selected.filter(
        group => group.layer === MEASUREMENT_LAYER
      )
      if (measurements.length > 0) {
        runMeasurementEdit(view, 'Delete Measurement', () => {
          for (const group of measurements) {
            if (ht.detach(group.id)) removed = true
          }
        })
      }
      const hasMarkupSelection =
        selected.some(group => group.layer !== MEASUREMENT_LAYER) ||
        (selected.length === 0 && ht.hasSelection())
      if (hasMarkupSelection) {
        runMarkupEdit(view, 'Delete Markup', () => {
          removed = ht.deleteSelected() || removed
        })
      }
    }
    if (removed) {
      view.isHtmlDirty = true
      for (const listener of actionStateListeners) listener()
      return true
    }
  }
  if (!dm.lookupGlobalCmd('erase')) return false
  dm.sendStringToExecute('erase')
  return true
}

/**
 * Observes live shortcut state, including active-document and selection changes.
 *
 * The listener is called immediately with the current state and may be called
 * more than once for an operation. Unsubscribe when the host control is removed.
 */
export function acapSubscribeShortCutActionState(
  listener: (state: AcUiShortCutToolbarActionState) => void
): () => void {
  let unbindViewSelection: (() => void) | null = null
  let unbindMarkup: (() => void) | undefined
  let disposed = false
  const sync = () => listener(acapGetShortCutActionState())
  const syncAfterChange = () =>
    queueMicrotask(() => {
      if (!disposed) sync()
    })
  const bindMarkup = () => {
    unbindMarkup?.()
    unbindMarkup = getMarkupStore().subscribe(syncAfterChange)
  }
  const bindViewSelection = (view: AcEdBaseView | null | undefined) => {
    unbindViewSelection?.()
    unbindViewSelection = null
    if (!view) return
    const { selectionSet } = view
    selectionSet.events.selectionAdded.addEventListener(sync)
    selectionSet.events.selectionRemoved.addEventListener(sync)
    view.editor.events.commandWillStart.addEventListener(syncAfterChange)
    view.editor.events.commandEnded.addEventListener(syncAfterChange)
    unbindViewSelection = () => {
      selectionSet.events.selectionAdded.removeEventListener(sync)
      selectionSet.events.selectionRemoved.removeEventListener(sync)
      view.editor.events.commandWillStart.removeEventListener(syncAfterChange)
      view.editor.events.commandEnded.removeEventListener(syncAfterChange)
    }
  }

  const onDocumentActivated = () => {
    const dm = AcApDocManager.tryGetInstance()
    if (!dm) return
    bindViewSelection(dm.curView)
    bindMarkup()
    sync()
  }
  const attachDocManager = (attempt = 0) => {
    if (disposed) return
    const dm = AcApDocManager.tryGetInstance()
    if (!dm) {
      // The toolbar may be created before the DocManager singleton is set.
      if (attempt < 20) queueMicrotask(() => attachDocManager(attempt + 1))
      return
    }
    dm.events.documentActivated.addEventListener(onDocumentActivated)
    bindViewSelection(dm.curView)
    bindMarkup()
    sync()
  }

  actionStateListeners.add(sync)
  eventBus.on('undo-stack-changed', sync)
  bindMarkup()
  const offMeasure = subscribeMeasurementSelection(syncAfterChange)
  sync()
  attachDocManager()

  return () => {
    disposed = true
    actionStateListeners.delete(sync)
    eventBus.off('undo-stack-changed', sync)
    unbindMarkup?.()
    offMeasure()
    unbindViewSelection?.()
    const dm = AcApDocManager.tryGetInstance()
    dm?.events.documentActivated.removeEventListener(onDocumentActivated)
  }
}

/**
 * Binds the native shortcut toolbar to the shared live actions and state.
 *
 * @param toolbar - Toolbar created for a view container.
 * @returns Cleanup that removes listeners.
 */
export function acapBindShortCutToolbarDocState(
  toolbar: AcUiShortCutToolbar
): () => void {
  toolbar.setActions({
    undo: () => acapRunShortCutAction('undo'),
    redo: () => acapRunShortCutAction('redo'),
    erase: () => acapRunShortCutAction('erase'),
    copy: () => AcApDocManager.instance.sendStringToExecute('copyclip'),
    cut: () => AcApDocManager.instance.sendStringToExecute('cutclip'),
    paste: () => AcApDocManager.instance.sendStringToExecute('pasteclip')
  })
  toolbar.setActionStateProvider(acapGetShortCutActionState)
  const unsubscribe = acapSubscribeShortCutActionState(() =>
    toolbar.syncActionState()
  )
  return () => {
    unsubscribe()
    toolbar.setActionStateProvider(undefined)
  }
}
