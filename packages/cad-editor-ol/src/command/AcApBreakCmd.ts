import {
  type AcApContext,
  AcApDocManager,
  AcEdCommand,
  AcEdOpenMode,
  AcEdPromptEntityOptions,
  AcEdPromptPointOptions,
  AcEdPromptStatus
} from '@mlightcad/cad-simple-viewer'
import { AcGePoint3d, type AcGePoint3dLike } from '@mlightcad/data-model'

import {
  breakCurve,
  isModifiableCurve,
  isOnLockedLayer,
  replaceEntity
} from '../composable/useModifyGeometry'
import { i18n } from '../locale'

const t = (key: string, params?: Record<string, unknown>) =>
  params ? i18n.global.t(key, params) : i18n.global.t(key)

/**
 * `BREAK` — break a curve at two points, removing the piece between them.
 * The object pick point doubles as the first break point (AutoCAD default);
 * the `First` keyword re-specifies it. Closed curves lose the arc from the
 * first point to the second (counter-clockwise), open curves lose the
 * interior segment. The replacement pieces inherit layer/color/linetype and
 * the whole edit is one undo step inside the command transaction.
 */
export class AcApBreakCmd extends AcEdCommand {
  constructor() {
    super()
    this.mode = AcEdOpenMode.Write
  }

  async execute(context: AcApContext) {
    if (context.doc.openMode < AcEdOpenMode.Write) {
      this.showMessage(t('command.ACAD.break.writeRequired'), 'warning')
      return
    }
    const editor = AcApDocManager.instance.editor
    const db = context.doc.database

    const selectOptions = new AcEdPromptEntityOptions(
      t('command.ACAD.break.promptSelect')
    )
    selectOptions.setRejectMessage(t('command.ACAD.break.invalidCurve'))
    const picked = await editor.getEntity(selectOptions)
    if (picked.status !== AcEdPromptStatus.OK || !picked.objectId) return
    const entity = db.tables.blockTable.getEntityById(picked.objectId)
    if (!entity) return
    if (!isModifiableCurve(entity)) {
      this.showMessage(t('command.ACAD.break.invalidCurve'), 'warning')
      return
    }
    if (isOnLockedLayer(db, entity)) {
      this.showMessage(t('command.ACAD.break.lockedLayer'), 'warning')
      return
    }

    const pickPoint =
      picked.pickedPoint ?? entity.getPointAtParam(entity.startParam)
    if (!pickPoint) return

    // Second break point, or re-specify the first one via the First keyword.
    const secondOptions = new AcEdPromptPointOptions(
      t('command.ACAD.break.promptSecond')
    )
    secondOptions.keywords.add(
      t('command.ACAD.break.firstPoint'),
      'First',
      t('command.ACAD.break.firstPoint')
    )
    secondOptions.basePoint = new AcGePoint3d(
      pickPoint.x,
      pickPoint.y,
      pickPoint.z ?? 0
    )
    secondOptions.useBasePoint = true
    const second = await editor.getPoint(secondOptions)

    let firstPoint: AcGePoint3dLike = pickPoint
    let secondPoint: AcGePoint3dLike | undefined
    if (second.status === AcEdPromptStatus.Keyword) {
      const firstOptions = new AcEdPromptPointOptions(
        t('command.ACAD.break.promptFirst')
      )
      firstOptions.basePoint = new AcGePoint3d(
        pickPoint.x,
        pickPoint.y,
        pickPoint.z ?? 0
      )
      firstOptions.useBasePoint = true
      const first = await editor.getPoint(firstOptions)
      if (first.status !== AcEdPromptStatus.OK || !first.value) return
      firstPoint = first.value
      const againOptions = new AcEdPromptPointOptions(
        t('command.ACAD.break.promptSecondPoint')
      )
      againOptions.basePoint = new AcGePoint3d(
        first.value.x,
        first.value.y,
        first.value.z ?? 0
      )
      againOptions.useBasePoint = true
      const again = await editor.getPoint(againOptions)
      if (again.status !== AcEdPromptStatus.OK || !again.value) return
      secondPoint = again.value
    } else if (second.status === AcEdPromptStatus.OK && second.value) {
      secondPoint = second.value
    } else {
      return
    }

    const pieces = breakCurve(entity, firstPoint, secondPoint)
    if (!pieces || pieces.length === 0) {
      this.showMessage(t('command.ACAD.break.noop'), 'warning')
      return
    }
    const added = replaceEntity(db, picked.objectId, pieces)
    if (added.length === 0) {
      this.showMessage(t('command.ACAD.break.noop'), 'warning')
      return
    }
    this.showMessage(t('command.ACAD.break.done'), 'success')
  }
}