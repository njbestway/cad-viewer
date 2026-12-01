import {
  type AcApContext,
  AcApDocManager,
  AcEdCommand,
  AcEdPromptSelectionOptions,
  AcEdPromptStatus
} from '@mlightcad/cad-simple-viewer'

import { buildSimilarSelectionFilter } from '../composable/useQuickSelect'
import { i18n } from '../locale'

const t = (key: string, params?: Record<string, unknown>) =>
  params ? i18n.global.t(key, params) : i18n.global.t(key)

/**
 * `SELECTSIMILAR` — select every object sharing the seed object's type and
 * layer (AutoCAD default settings). Uses the pickfirst selection when one
 * exists, otherwise prompts for a single seed object. The match runs through
 * the same selection-filter predicate engine as Quick Select.
 */
export class AcApSelectSimilarCmd extends AcEdCommand {
  async execute(context: AcApContext) {
    const editor = AcApDocManager.instance.editor
    const selectionSet = context.view.selectionSet

    // 1. Seed: pickfirst selection, else a single pick.
    let seedIds = selectionSet.ids
    if (seedIds.length === 0) {
      const options = new AcEdPromptSelectionOptions(
        t('command.ACAD.selectsimilar.prompt')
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

    // 2. Match type + layer across the drawing.
    const seed = context.doc.database.tables.blockTable.getEntityById(
      seedIds[0]
    )
    if (!seed) return
    const filter = buildSimilarSelectionFilter(seed)
    const matchedIds = editor.selectAll(filter).value?.ids ?? []

    // 3. Replace the selection with the matches.
    selectionSet.clear()
    if (matchedIds.length > 0) selectionSet.add(matchedIds)
    this.showMessage(
      t('command.ACAD.selectsimilar.selected', { count: matchedIds.length }),
      matchedIds.length > 0 ? 'success' : 'warning'
    )
  }
}