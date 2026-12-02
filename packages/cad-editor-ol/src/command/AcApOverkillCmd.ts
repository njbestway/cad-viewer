import {
  type AcApContext,
  AcApDocManager,
  AcEdCommand,
  AcEdOpenMode,
  AcEdPromptSelectionOptions,
  AcEdPromptStatus
} from '@mlightcad/cad-simple-viewer'

import { findDuplicateIds } from '../composable/useOverkill'
import { i18n } from '../locale'

const t = (key: string, params?: Record<string, unknown>) =>
  params ? i18n.global.t(key, params) : i18n.global.t(key)

/**
 * `OVERKILL` — delete duplicate / fully overlapping objects. Uses the
 * pickfirst selection when one exists, otherwise prompts for objects, then
 * removes every entity whose geometry coincides with an earlier one on the
 * same layer (Smart Blocks shape fingerprints, AutoCAD default tolerance).
 * The erasure goes through the entity service, so one undo restores all
 * removed objects.
 */
export class AcApOverkillCmd extends AcEdCommand {
  constructor() {
    super()
    this.mode = AcEdOpenMode.Write
  }

  async execute(context: AcApContext) {
    if (context.doc.openMode < AcEdOpenMode.Write) {
      this.showMessage(t('command.ACAD.overkill.writeRequired'), 'warning')
      return
    }
    const editor = AcApDocManager.instance.editor
    const selectionSet = context.view.selectionSet

    // 1. Candidates: pickfirst selection, else prompt.
    let ids = selectionSet.ids
    if (ids.length === 0) {
      const options = new AcEdPromptSelectionOptions(
        t('command.ACAD.overkill.promptSelect')
      )
      const result = await editor.getSelection(options)
      if (
        result.status !== AcEdPromptStatus.OK ||
        !result.value ||
        result.value.count === 0
      ) {
        return
      }
      ids = result.value.ids
    }

    // 2. Geometry fingerprints decide which copies are redundant.
    const duplicates = findDuplicateIds(context.doc.database, ids)
    if (duplicates.length === 0) {
      this.showMessage(t('command.ACAD.overkill.none'), 'info')
      return
    }

    // 3. Erase through the service (undoable, skips locked layers).
    const removed = context.doc.entityService.eraseEntities(duplicates)
    selectionSet.clear()
    this.showMessage(
      t('command.ACAD.overkill.done', { count: removed }),
      'success'
    )
  }
}