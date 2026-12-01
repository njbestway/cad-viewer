import { type AcApContext, AcEdCommand } from '@mlightcad/cad-simple-viewer'

import { useDialogManager } from '../composable'

/**
 * `DATAEXTRACTION` — open the data extraction wizard that turns drawing
 * objects into a quantity / BOM table and exports it straight to Excel
 * (.xlsx) or CSV, entirely client-side (alias `DX`).
 */
export class AcApDataExtractionCmd extends AcEdCommand {
  async execute(_context: AcApContext) {
    const { toggleDialog } = useDialogManager()
    toggleDialog('DataExtractionDlg', true)
  }
}