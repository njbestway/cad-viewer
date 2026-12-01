import {
  type AcApContext,
  AcApDocManager,
  AcEdCommand,
  AcEdOpenMode,
  AcEdPromptSelectionOptions,
  AcEdPromptStatus
} from '@mlightcad/cad-simple-viewer'
import { AcDbArc, AcDbCircle } from '@mlightcad/data-model'

import { addCenterMarks } from '../composable/useCenterGeometry'
import { i18n } from '../locale'

const t = (key: string, params?: Record<string, unknown>) =>
  params ? i18n.global.t(key, params) : i18n.global.t(key)

/**
 * `CENTERMARK` — draws a cross center mark at the center of every selected
 * circle or arc. Other selected objects are ignored.
 */
export class AcApCenterMarkCmd extends AcEdCommand {
  async execute(context: AcApContext) {
    if (context.doc.openMode < AcEdOpenMode.Write) {
      this.showMessage(t('command.ACAD.centermark.writeRequired'), 'warning')
      return
    }
    const options = new AcEdPromptSelectionOptions(
      t('command.ACAD.centermark.prompt')
    )
    const result = await AcApDocManager.instance.editor.getSelection(options)
    if (
      result.status !== AcEdPromptStatus.OK ||
      !result.value ||
      result.value.count === 0
    ) {
      return
    }
    const blockTable = context.doc.database.tables.blockTable
    const sources = result.value.ids
      .map(id => blockTable.getEntityById(id))
      .filter(
        (entity): entity is AcDbCircle | AcDbArc =>
          entity instanceof AcDbCircle || entity instanceof AcDbArc
      )
    if (sources.length === 0) {
      this.showMessage(t('command.ACAD.centermark.none'), 'warning')
      return
    }
    const count = addCenterMarks(context.doc.database, context.view, sources)
    this.showMessage(
      t('command.ACAD.centermark.created', { count }),
      count > 0 ? 'success' : 'warning'
    )
  }
}