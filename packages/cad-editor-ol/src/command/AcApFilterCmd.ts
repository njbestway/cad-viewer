import { AcApContext, AcEdCommand } from '@mlightcad/cad-simple-viewer'

import { useDialogManager } from '../composable'

/**
 * filter command:
 * opens the Object Selection Filters dialog so users can combine multiple
 * property conditions with AND / OR and update the active selection set.
 */
export class AcApFilterCmd extends AcEdCommand {
  async execute(_context: AcApContext) {
    const { toggleDialog } = useDialogManager()
    // Reuse centralized dialog manager to open the registered dialog by name.
    toggleDialog('FilterDlg', true)
  }
}