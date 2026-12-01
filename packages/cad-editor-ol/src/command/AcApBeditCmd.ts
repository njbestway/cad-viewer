import {
  type AcApContext,
  AcApDocManager,
  AcEdCommand,
  AcEdOpenMode,
  AcEdPromptSelectionOptions,
  AcEdPromptStatus
} from '@mlightcad/cad-simple-viewer'
import { AcDbBlockReference } from '@mlightcad/data-model'

import { startBlockEdit, useBlockEdit } from '../composable/useBlockEdit'
import { i18n } from '../locale'

const t = (key: string, params?: Record<string, unknown>) =>
  params ? i18n.global.t(key, params) : i18n.global.t(key)

/**
 * `BEDIT` — open a block definition in the graphical block editor (alias
 * `BE`). Uses the pickfirst INSERT when one is selected, otherwise prompts
 * for a block reference. The definition's content becomes an isolated
 * working set in model space; the floating editor bar saves or discards it.
 */
export class AcApBeditCmd extends AcEdCommand {
  async execute(context: AcApContext) {
    if (context.doc.openMode < AcEdOpenMode.Write) {
      this.showMessage(t('command.ACAD.bedit.writeRequired'), 'warning')
      return
    }
    const { isEditing } = useBlockEdit()
    if (isEditing.value) {
      this.showMessage(t('command.ACAD.bedit.alreadyEditing'), 'warning')
      return
    }

    // 1. Resolve the block name from pickfirst or a single pick.
    const blockTable = context.doc.database.tables.blockTable
    let blockName: string | undefined
    const pickfirst = context.view.selectionSet.ids
    if (pickfirst.length > 0) {
      const entity = blockTable.getEntityById(pickfirst[0])
      if (entity instanceof AcDbBlockReference) {
        blockName = entity.blockName
      }
    }
    if (!blockName) {
      const options = new AcEdPromptSelectionOptions(
        t('command.ACAD.bedit.prompt')
      )
      options.singleOnly = true
      const result = await AcApDocManager.instance.editor.getSelection(options)
      if (
        result.status !== AcEdPromptStatus.OK ||
        !result.value ||
        result.value.count === 0
      ) {
        return
      }
      const entity = blockTable.getEntityById(result.value.ids[0])
      if (!(entity instanceof AcDbBlockReference)) {
        this.showMessage(t('command.ACAD.bedit.notBlock'), 'warning')
        return
      }
      blockName = entity.blockName
    }

    // 2. Open the working-set session.
    const outcome = startBlockEdit(blockName)
    switch (outcome) {
      case 'ok':
        this.showMessage(
          t('command.ACAD.bedit.started', { name: blockName }),
          'success'
        )
        break
      case 'notFound':
        this.showMessage(t('command.ACAD.bedit.notFound'), 'warning')
        break
      case 'protected':
        this.showMessage(t('command.ACAD.bedit.protected'), 'warning')
        break
      case 'alreadyEditing':
        this.showMessage(t('command.ACAD.bedit.alreadyEditing'), 'warning')
        break
      case 'noDocument':
        break
    }
  }
}