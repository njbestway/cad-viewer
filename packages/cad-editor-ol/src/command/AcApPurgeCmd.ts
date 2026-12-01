import {
  type AcApContext,
  AcEdCommand,
  AcEdOpenMode
} from '@mlightcad/cad-simple-viewer'

import { useDialogManager } from '../composable'
import { i18n } from '../locale'

/**
 * `PURGE` — open the Purge dialog listing unused symbol-table records
 * (blocks, layers, linetypes, text styles, dimension styles) so the drawing
 * can be slimmed down before saving or sharing.
 */
export class AcApPurgeCmd extends AcEdCommand {
  async execute(context: AcApContext) {
    if (context.doc.openMode < AcEdOpenMode.Write) {
      this.showMessage(
        i18n.global.t('command.ACAD.purge.writeRequired'),
        'warning'
      )
      return
    }
    const { toggleDialog } = useDialogManager()
    toggleDialog('PurgeDlg', true)
  }
}