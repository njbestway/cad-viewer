import { AcApContext, AcEdCommand } from '@mlightcad/cad-simple-viewer'

import { store } from '../app'

/**
 * `QUICKPROPERTIES` — toggle the compact floating properties panel for the
 * current selection (AutoCAD Ctrl+Shift+P). Shares the Properties palette's
 * data pipeline and editors; stays open while the selection changes.
 */
export class AcApQuickPropertiesCmd extends AcEdCommand {
  async execute(_context: AcApContext) {
    store.dialogs.quickProperties = !store.dialogs.quickProperties
  }
}