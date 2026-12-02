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
  measurePoints,
  placePoints
} from '../composable/useModifyGeometry'
import { i18n } from '../locale'

const t = (key: string, params?: Record<string, unknown>) =>
  params ? i18n.global.t(key, params) : i18n.global.t(key)

/** Upper bound on generated points so a tiny interval cannot flood the DB. */
const MAX_POINTS = 10000

/**
 * `MEASURE` — place POINT entities along a curve at a fixed distance from its
 * start point. The trailing remainder shorter than the interval gets no
 * point; the curve itself is never modified.
 */
export class AcApMeasureCmd extends AcEdCommand {
  constructor() {
    super()
    this.mode = AcEdOpenMode.Write
  }

  async execute(context: AcApContext) {
    if (context.doc.openMode < AcEdOpenMode.Write) {
      this.showMessage(t('command.ACAD.measure.writeRequired'), 'warning')
      return
    }
    const editor = AcApDocManager.instance.editor
    const db = context.doc.database

    const selectOptions = new AcEdPromptEntityOptions(
      t('command.ACAD.measure.promptSelect')
    )
    selectOptions.setRejectMessage(t('command.ACAD.measure.invalidCurve'))
    const picked = await editor.getEntity(selectOptions)
    if (picked.status !== AcEdPromptStatus.OK || !picked.objectId) return
    const entity = db.tables.blockTable.getEntityById(picked.objectId)
    if (!entity) return
    if (!isModifiableCurve(entity)) {
      this.showMessage(t('command.ACAD.measure.invalidCurve'), 'warning')
      return
    }
    if (isOnLockedLayer(db, entity)) {
      this.showMessage(t('command.ACAD.measure.lockedLayer'), 'warning')
      return
    }

    const distanceOptions = new AcEdPromptDistanceOptions(
      t('command.ACAD.measure.promptDistance')
    )
    distanceOptions.allowZero = false
    distanceOptions.allowNegative = false
    const distance = await editor.getDistance(distanceOptions)
    if (
      distance.status !== AcEdPromptStatus.OK ||
      distance.value == null ||
      distance.value <= 0
    ) {
      return
    }
    if ((curveLength(entity) ?? 0) / distance.value > MAX_POINTS) {
      this.showMessage(t('command.ACAD.measure.tooMany'), 'warning')
      return
    }

    const points = measurePoints(entity, distance.value)
    const placed = placePoints(db, points)
    this.showMessage(
      t('command.ACAD.measure.done', { count: placed }),
      placed > 0 ? 'success' : 'warning'
    )
  }
}