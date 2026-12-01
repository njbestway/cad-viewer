import { type AcApContext, AcEdCommand } from '@mlightcad/cad-simple-viewer'

import { store } from '../app'

/**
 * `ACTIVITYINSIGHTS` — open the Activity Insights palette: a persisted
 * timeline of command runs and entity/layer changes for the active drawing
 * (AutoCAD 2026 Activity Insights).
 */
export class AcApActivityCmd extends AcEdCommand {
  async execute(_context: AcApContext) {
    store.dialogs.activePaletteTab = 'activity'
    store.dialogs.layerManager = true
  }
}