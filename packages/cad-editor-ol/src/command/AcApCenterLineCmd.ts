import {
  type AcApContext,
  AcApDocManager,
  AcEdCommand,
  AcEdOpenMode,
  AcEdPromptSelectionOptions,
  AcEdPromptStatus
} from '@mlightcad/cad-simple-viewer'

import { addCenterLineBetween } from '../composable/useCenterGeometry'
import { i18n } from '../locale'

const t = (key: string, params?: Record<string, unknown>) =>
  params ? i18n.global.t(key, params) : i18n.global.t(key)

/**
 * `CENTERLINE` — draws one center line between two circles/arcs (through
 * their centers) or two parallel lines (their midline).
 */
export class AcApCenterLineCmd extends AcEdCommand {
  async execute(context: AcApContext) {
    if (context.doc.openMode < AcEdOpenMode.Write) {
      this.showMessage(t('command.ACAD.centerline.writeRequired'), 'warning')
      return
    }
    const options = new AcEdPromptSelectionOptions(
      t('command.ACAD.centerline.prompt')
    )
    const result = await AcApDocManager.instance.editor.getSelection(options)
    if (
      result.status !== AcEdPromptStatus.OK ||
      !result.value ||
      result.value.count === 0
    ) {
      return
    }
    if (result.value.count !== 2) {
      this.showMessage(t('command.ACAD.centerline.needTwo'), 'warning')
      return
    }
    const blockTable = context.doc.database.tables.blockTable
    const first = blockTable.getEntityById(result.value.ids[0])
    const second = blockTable.getEntityById(result.value.ids[1])
    if (!first || !second) return
    const ok = addCenterLineBetween(
      context.doc.database,
      context.view,
      first,
      second
    )
    this.showMessage(
      ok
        ? t('command.ACAD.centerline.created')
        : t('command.ACAD.centerline.invalid'),
      ok ? 'success' : 'warning'
    )
  }
}