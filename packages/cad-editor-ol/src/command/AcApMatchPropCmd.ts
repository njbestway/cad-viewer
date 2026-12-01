import {
  type AcApContext,
  AcApDocManager,
  AcEdCommand,
  AcEdOpenMode,
  AcEdPromptSelectionOptions,
  AcEdPromptStatus
} from '@mlightcad/cad-simple-viewer'
import { watch } from 'vue'

import { useDialogManager } from '../composable'
import { applyMatchProperties } from '../composable/useMatchProp'
import { i18n } from '../locale'

const t = (key: string, params?: Record<string, unknown>) =>
  params ? i18n.global.t(key, params) : i18n.global.t(key)

/** Resolves when the named modeless dialog is closed by the user. */
function waitForDialogClose(name: string): Promise<void> {
  const { getDialogByName } = useDialogManager()
  const dialog = getDialogByName(name)
  if (!dialog || !dialog.visible) return Promise.resolve()
  return new Promise(resolve => {
    const stop = watch(
      () => dialog.visible,
      visible => {
        if (!visible) {
          stop()
          resolve()
        }
      }
    )
  })
}

/**
 * `MATCHPROP` — apply the display properties of one source object to other
 * objects (AutoCAD's highest-frequency edit tool, alias `MA`).
 *
 * Prompts for a source object, then destination objects. The destination
 * prompt offers a `Settings` keyword that opens the Property Settings dialog
 * (which traits to copy). The whole paint is one undo step; objects on locked
 * layers are skipped.
 */
export class AcApMatchPropCmd extends AcEdCommand {
  async execute(context: AcApContext) {
    if (context.doc.openMode < AcEdOpenMode.Write) {
      this.showMessage(t('command.ACAD.matchprop.writeRequired'), 'warning')
      return
    }
    const editor = AcApDocManager.instance.editor

    // 1. Source object (single pick).
    const sourceOptions = new AcEdPromptSelectionOptions(
      t('command.ACAD.matchprop.sourcePrompt')
    )
    sourceOptions.singleOnly = true
    sourceOptions.allowObjectOnLockedLayer = true
    const sourceResult = await editor.getSelection(sourceOptions)
    if (
      sourceResult.status !== AcEdPromptStatus.OK ||
      !sourceResult.value ||
      sourceResult.value.count === 0
    ) {
      return
    }
    const sourceId = sourceResult.value.ids[0]

    // 2. Destination objects, with a Settings keyword loop.
    while (true) {
      const destOptions = new AcEdPromptSelectionOptions(
        t('command.ACAD.matchprop.destPrompt')
      )
      destOptions.keywords.add(
        t('command.ACAD.matchprop.settingsKeyword'),
        'Settings',
        'Settings'
      )
      const destResult = await editor.getSelection(destOptions)
      if (
        destResult.status === AcEdPromptStatus.Keyword &&
        destResult.stringResult === 'Settings'
      ) {
        const { toggleDialog } = useDialogManager()
        toggleDialog('MatchPropDlg', true)
        await waitForDialogClose('MatchPropDlg')
        continue
      }
      if (
        destResult.status !== AcEdPromptStatus.OK ||
        !destResult.value ||
        destResult.value.count === 0
      ) {
        return
      }
      const count = applyMatchProperties(
        context.doc.database,
        sourceId,
        destResult.value.ids
      )
      this.showMessage(
        t('command.ACAD.matchprop.applied', { count }),
        count > 0 ? 'success' : 'warning'
      )
      return
    }
  }
}