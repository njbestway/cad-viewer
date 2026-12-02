import {
  type AcApContext,
  AcApDocManager,
  AcEdCommand,
  AcEdOpenMode,
  AcEdPromptEntityOptions,
  AcEdPromptKeywordOptions,
  AcEdPromptSelectionOptions,
  AcEdPromptStatus
} from '@mlightcad/cad-simple-viewer'
import { AcDbObjectId } from '@mlightcad/data-model'

import {
  applyDrawOrder,
  installDrawOrderSync,
  type MlDrawOrderMode
} from '../composable/useDrawOrder'
import { i18n } from '../locale'

const t = (key: string, params?: Record<string, unknown>) =>
  params ? i18n.global.t(key, params) : i18n.global.t(key)

/**
 * `DRAWORDER` — move the selected objects to the front / back of the draw
 * order, or immediately above / below a reference object. The new order is
 * persisted as a SORTENTSTABLE (one undo step) and re-applied to the render;
 * the same subscription re-applies it on undo/redo.
 */
export class AcApDrawOrderCmd extends AcEdCommand {
  constructor() {
    super()
    this.mode = AcEdOpenMode.Write
  }

  async execute(context: AcApContext) {
    if (context.doc.openMode < AcEdOpenMode.Write) {
      this.showMessage(t('command.ACAD.draworder.writeRequired'), 'warning')
      return
    }
    const db = context.doc.database
    installDrawOrderSync(db)
    const editor = AcApDocManager.instance.editor

    // 1. Objects to reorder.
    const selectOptions = new AcEdPromptSelectionOptions(
      t('command.ACAD.draworder.promptSelect')
    )
    selectOptions.allowObjectOnLockedLayer = true
    const selection = await editor.getSelection(selectOptions)
    if (
      selection.status !== AcEdPromptStatus.OK ||
      !selection.value ||
      selection.value.count === 0
    ) {
      return
    }
    const ids = selection.value.ids

    // 2. Ordering option.
    const mode = await this.promptMode()
    if (!mode) return

    // 3. Reference object for above / under.
    let referenceId: AcDbObjectId | undefined
    if (mode === 'above' || mode === 'under') {
      const refOptions = new AcEdPromptEntityOptions(
        t('command.ACAD.draworder.promptReference')
      )
      refOptions.allowObjectOnLockedLayer = true
      const ref = await editor.getEntity(refOptions)
      if (ref.status !== AcEdPromptStatus.OK || !ref.objectId) return
      referenceId = ref.objectId
    }

    applyDrawOrder(db, ids, mode, referenceId)
    this.showMessage(
      t('command.ACAD.draworder.done', { count: ids.length }),
      'success'
    )
  }

  /** Keyword prompt for the ordering option; `undefined` aborts. */
  private async promptMode(): Promise<MlDrawOrderMode | undefined> {
    const prompt = new AcEdPromptKeywordOptions(
      t('command.ACAD.draworder.promptMode')
    )
    prompt.allowNone = true
    const modes: MlDrawOrderMode[] = ['front', 'back', 'above', 'under']
    for (const mode of modes) {
      const keyword = prompt.keywords.add(
        t(`command.ACAD.draworder.${mode}`),
        mode,
        t(`command.ACAD.draworder.${mode}`)
      )
      if (mode === 'front') prompt.keywords.default = keyword
    }
    const result = await AcApDocManager.instance.editor.getKeywords(prompt)
    if (result.status === AcEdPromptStatus.None) return 'front'
    if (
      result.status !== AcEdPromptStatus.OK &&
      result.status !== AcEdPromptStatus.Keyword
    ) {
      return undefined
    }
    const key = result.stringResult?.toLowerCase() as MlDrawOrderMode
    return modes.includes(key) ? key : 'front'
  }
}