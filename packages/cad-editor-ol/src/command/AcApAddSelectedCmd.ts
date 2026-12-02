import {
  type AcApContext,
  AcApDocManager,
  AcEdCommand,
  AcEdOpenMode,
  AcEdPromptSelectionOptions,
  AcEdPromptStatus
} from '@mlightcad/cad-simple-viewer'
import { AcDbBlockReference } from '@mlightcad/data-model'

import { i18n } from '../locale'

const t = (key: string, params?: Record<string, unknown>) =>
  params ? i18n.global.t(key, params) : i18n.global.t(key)

/**
 * Seed entity type → drawing command that creates a new object of the same
 * kind. Types without a creation command in this editor report "unsupported"
 * instead of guessing a near-equivalent command.
 */
const TYPE_TO_COMMAND: Record<string, string> = {
  Line: 'line',
  Circle: 'circle',
  Arc: 'arc',
  Ellipse: 'ellipse',
  Polyline: 'pline',
  '2dPolyline': 'pline',
  '3dPolyline': 'pline',
  Point: 'point',
  Ray: 'ray',
  Xline: 'xline',
  Spline: 'spline',
  MText: 'mtext',
  Leader: 'leader',
  MLeader: 'mleader',
  MLine: 'mline',
  Hatch: 'hatch'
}

/**
 * `ADDSELECTED` — create a new object of the same type as a seed object,
 * inheriting its current-property defaults (layer, color, linetype,
 * lineweight) before launching the matching drawing command.
 *
 * Uses the pickfirst selection when one exists, otherwise prompts for a
 * single seed object. Block references relaunch `-INSERT` pre-filled with the
 * seed's block name, mirroring AutoCAD behavior.
 */
export class AcApAddSelectedCmd extends AcEdCommand {
  async execute(context: AcApContext) {
    if (context.doc.openMode < AcEdOpenMode.Write) {
      this.showMessage(t('command.ACAD.addselected.writeRequired'), 'warning')
      return
    }
    const editor = AcApDocManager.instance.editor
    const selectionSet = context.view.selectionSet

    // 1. Seed: pickfirst selection, else a single pick.
    let seedIds = selectionSet.ids
    if (seedIds.length === 0) {
      const options = new AcEdPromptSelectionOptions(
        t('command.ACAD.addselected.prompt')
      )
      options.singleOnly = true
      options.allowObjectOnLockedLayer = true
      const result = await editor.getSelection(options)
      if (
        result.status !== AcEdPromptStatus.OK ||
        !result.value ||
        result.value.count === 0
      ) {
        return
      }
      seedIds = result.value.ids
    }
    const seed = context.doc.database.tables.blockTable.getEntityById(
      seedIds[0]
    )
    if (!seed) return

    // 2. Resolve the creation command for the seed type.
    let script: string
    if (seed instanceof AcDbBlockReference) {
      // -INSERT reads the block name from the queued script input.
      script = `-insert\n${seed.blockName}`
    } else {
      const command = TYPE_TO_COMMAND[seed.type]
      if (!command) {
        this.showMessage(
          t('command.ACAD.addselected.unsupported', { type: seed.type }),
          'warning'
        )
        return
      }
      script = command
    }

    // 3. Inherit the seed's display traits as current-property defaults so
    // the launched command creates the new object on the same layer etc.
    const db = context.doc.database
    db.clayer = seed.layer
    db.cecolor = seed.color.clone()
    db.celtype = seed.lineType
    db.celweight = seed.lineWeight

    // 4. Hand over to the drawing command with a clean selection.
    selectionSet.clear()
    AcApDocManager.instance.sendStringToExecute(script)
  }
}