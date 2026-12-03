import type { AcApContext } from '../app/index.js'
import { AcEdCommand } from '../editor/index.js'
import { AcApI18n } from '../i18n/index.js'

/**
 * SELECTALL command (AutoCAD Ctrl+A): replaces the current selection with
 * every selectable entity in the active layout.
 *
 * Reuses the layout-aware collection behind the `ALL` selection keyword, so
 * off/frozen layers and hidden entities stay unselected while locked-layer
 * entities are included (idle selection allows them). Pure selection never
 * modifies the database, so the command runs in every open mode.
 */
export class AcApSelectAllCmd extends AcEdCommand {
  async execute(context: AcApContext) {
    const view = context.view
    if (!view.entitySelectionEnabled) return

    const ids = view.collectAllSelectionIds()
    view.applySelection(ids, 'replace')

    // Mirror the idle replace-pick path: overlay selection must not survive
    // a whole-drawing selection.
    const htmlTransientManager = (
      view as typeof view & {
        htmlTransientManager?: { deselectAll(): void }
      }
    ).htmlTransientManager
    htmlTransientManager?.deselectAll()

    // AcApI18n.t has no interpolation; fill the placeholder manually.
    this.showMessage(
      AcApI18n.t('main.inputManager.selection.found').replace(
        '{count}',
        String(view.selectionSet.count)
      )
    )
  }
}