import {
  type AcApContext,
  AcApDocManager,
  AcEdCommand,
  AcEdOpenMode,
  AcEdPromptDistanceOptions,
  AcEdPromptEntityOptions,
  AcEdPromptStatus
} from '@mlightcad/cad-simple-viewer'

import {
  curveLength,
  isModifiableCurve,
  isOnLockedLayer,
  lengthenCurve,
  replaceEntity
} from '../composable/useModifyGeometry'
import { i18n } from '../locale'

const t = (key: string, params?: Record<string, unknown>) =>
  params ? i18n.global.t(key, params) : i18n.global.t(key)

type LengthenMode = 'delta' | 'percent' | 'total'

/**
 * `LENGTHEN` — change the length of an open curve (and the included angle of
 * an arc) by a delta, a percentage, or an absolute total. The end nearer to
 * the pick point moves; the opposite end stays fixed. Shrinking splits the
 * curve, extending pushes the moving end along its tangent and trims back to
 * the exact target. Closed curves are refused (AutoCAD parity).
 */
export class AcApLengthenCmd extends AcEdCommand {
  constructor() {
    super()
    this.mode = AcEdOpenMode.Write
  }

  async execute(context: AcApContext) {
    if (context.doc.openMode < AcEdOpenMode.Write) {
      this.showMessage(t('command.ACAD.lengthen.writeRequired'), 'warning')
      return
    }
    const editor = AcApDocManager.instance.editor
    const db = context.doc.database

    // Object pick with the mode keywords attached (AutoCAD prompt order).
    const selectOptions = new AcEdPromptEntityOptions(
      t('command.ACAD.lengthen.promptSelect')
    )
    selectOptions.setRejectMessage(t('command.ACAD.lengthen.invalidCurve'))
    selectOptions.keywords.add(
      t('command.ACAD.lengthen.modeDelta'),
      'Delta',
      t('command.ACAD.lengthen.modeDelta')
    )
    selectOptions.keywords.add(
      t('command.ACAD.lengthen.modePercent'),
      'Percent',
      t('command.ACAD.lengthen.modePercent')
    )
    selectOptions.keywords.add(
      t('command.ACAD.lengthen.modeTotal'),
      'Total',
      t('command.ACAD.lengthen.modeTotal')
    )
    let mode: LengthenMode = 'delta'
    let picked = await editor.getEntity(selectOptions)
    if (picked.status === AcEdPromptStatus.Keyword) {
      const keyword = picked.stringResult?.toLowerCase()
      mode =
        keyword === 'percent' ? 'percent' : keyword === 'total' ? 'total' : 'delta'
      const objectOptions = new AcEdPromptEntityOptions(
        t('command.ACAD.lengthen.promptSelectObject')
      )
      objectOptions.setRejectMessage(t('command.ACAD.lengthen.invalidCurve'))
      picked = await editor.getEntity(objectOptions)
    }
    if (picked.status !== AcEdPromptStatus.OK || !picked.objectId) return
    const entity = db.tables.blockTable.getEntityById(picked.objectId)
    if (!entity) return
    if (!isModifiableCurve(entity)) {
      this.showMessage(t('command.ACAD.lengthen.invalidCurve'), 'warning')
      return
    }
    if (isOnLockedLayer(db, entity)) {
      this.showMessage(t('command.ACAD.lengthen.lockedLayer'), 'warning')
      return
    }
    if (entity.closed) {
      this.showMessage(t('command.ACAD.lengthen.closedCurve'), 'warning')
      return
    }

    const value = await this.promptValue(mode)
    if (value == null) return
    const len = curveLength(entity)
    if (len == null) {
      this.showMessage(t('command.ACAD.lengthen.failed'), 'warning')
      return
    }
    const targetLength =
      mode === 'delta'
        ? len + value
        : mode === 'percent'
          ? (len * value) / 100
          : value

    // The end nearer to the pick point is the one that moves.
    let extendStart = false
    if (picked.pickedPoint) {
      const start = entity.getPointAtParam(entity.startParam)
      const end = entity.getPointAtParam(entity.endParam)
      if (start && end) {
        const p = picked.pickedPoint
        const dStart = Math.hypot(p.x - start.x, p.y - start.y)
        const dEnd = Math.hypot(p.x - end.x, p.y - end.y)
        extendStart = dStart < dEnd
      }
    }

    const pieces = lengthenCurve(entity, targetLength, extendStart)
    if (!pieces || pieces.length === 0) {
      this.showMessage(t('command.ACAD.lengthen.failed'), 'warning')
      return
    }
    const added = replaceEntity(db, picked.objectId, pieces)
    if (added.length === 0) {
      this.showMessage(t('command.ACAD.lengthen.failed'), 'warning')
      return
    }
    this.showMessage(t('command.ACAD.lengthen.done'), 'success')
  }

  /** Prompt the mode-specific numeric value; `undefined` aborts the command. */
  private async promptValue(
    mode: LengthenMode
  ): Promise<number | undefined> {
    const key =
      mode === 'delta'
        ? 'promptDelta'
        : mode === 'percent'
          ? 'promptPercent'
          : 'promptTotal'
    const options = new AcEdPromptDistanceOptions(
      t(`command.ACAD.lengthen.${key}`)
    )
    options.allowZero = false
    options.allowNegative = mode === 'delta'
    const result = await AcApDocManager.instance.editor.getDistance(options)
    if (result.status !== AcEdPromptStatus.OK || result.value == null) {
      return undefined
    }
    return result.value
  }
}