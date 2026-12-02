import {
  type AcApContext,
  AcApDocManager,
  AcEdCommand,
  AcEdOpenMode,
  AcEdPromptEntityOptions,
  AcEdPromptIntegerOptions,
  AcEdPromptStatus
} from '@mlightcad/cad-simple-viewer'

import {
  divisionPoints,
  isModifiableCurve,
  isOnLockedLayer,
  placePoints
} from '../composable/useModifyGeometry'
import { i18n } from '../locale'

const t = (key: string, params?: Record<string, unknown>) =>
  params ? i18n.global.t(key, params) : i18n.global.t(key)

/**
 * `DIVIDE` — place POINT entities along a curve at equal-length intervals.
 * `n` segments produce `n - 1` interior points; the curve itself is never
 * modified. Point appearance follows the current PDMODE/PDSIZE settings.
 */
export class AcApDivideCmd extends AcEdCommand {
  constructor() {
    super()
    this.mode = AcEdOpenMode.Write
  }

  async execute(context: AcApContext) {
    if (context.doc.openMode < AcEdOpenMode.Write) {
      this.showMessage(t('command.ACAD.divide.writeRequired'), 'warning')
      return
    }
    const editor = AcApDocManager.instance.editor
    const db = context.doc.database

    const selectOptions = new AcEdPromptEntityOptions(
      t('command.ACAD.divide.promptSelect')
    )
    selectOptions.setRejectMessage(t('command.ACAD.divide.invalidCurve'))
    const picked = await editor.getEntity(selectOptions)
    if (picked.status !== AcEdPromptStatus.OK || !picked.objectId) return
    const entity = db.tables.blockTable.getEntityById(picked.objectId)
    if (!entity) return
    if (!isModifiableCurve(entity)) {
      this.showMessage(t('command.ACAD.divide.invalidCurve'), 'warning')
      return
    }
    if (isOnLockedLayer(db, entity)) {
      this.showMessage(t('command.ACAD.divide.lockedLayer'), 'warning')
      return
    }

    const countOptions = new AcEdPromptIntegerOptions(
      t('command.ACAD.divide.promptSegments'),
      2,
      32767
    )
    const count = await editor.getInteger(countOptions)
    if (count.status !== AcEdPromptStatus.OK || count.value == null) return

    const points = divisionPoints(entity, count.value)
    const placed = placePoints(db, points)
    this.showMessage(
      t('command.ACAD.divide.done', { count: placed }),
      placed > 0 ? 'success' : 'warning'
    )
  }
}