import { type AcApContext, AcEdCommand } from '@mlightcad/cad-simple-viewer'

import { useDialogManager } from '../composable'

/**
 * `LAYERSTATE` — open the Layer States Manager dialog: save the current
 * layer configuration under a name, then restore or delete saved states.
 * Saving works in read-only mode; restoring is guarded by the dialog.
 */
export class AcApLayerStatesCmd extends AcEdCommand {
  async execute(_context: AcApContext) {
    const { toggleDialog } = useDialogManager()
    toggleDialog('LayerStatesDlg', true)
  }
}