import { AcDbPoint, AcGePoint3d, AcGePoint3dLike } from '@mlightcad/data-model'

import { AcApContext, AcApDocManager } from '../../app/index.js'
import {
  AcEdBaseView,
  AcEdCommand,
  AcEdOpenMode,
  AcEdPreviewJig,
  AcEdPromptPointOptions,
  AcEdPromptStatus
} from '../../editor/index.js'
import { AcApI18n } from '../../i18n/index.js'

/**
 * Hover preview showing the point marker at the cursor before the click,
 * mirroring the committed PDMODE/PDSIZE appearance.
 */
class AcApPointJig extends AcEdPreviewJig<AcGePoint3dLike> {
  private readonly _point: AcDbPoint
  private _updated = false

  constructor(view: AcEdBaseView) {
    super(view)
    this._point = new AcDbPoint()
  }

  get entity() {
    return this._point
  }

  update(value: AcGePoint3dLike) {
    this._point.position = new AcGePoint3d(value)
    this._updated = true
  }

  override render() {
    // Nothing to show before the first cursor sample.
    if (this._updated) super.render()
  }
}

/**
 * Command to create point objects continuously.
 *
 * Behavior is aligned with AutoCAD POINT:
 * - Prompt for a point.
 * - Create one `AcDbPoint` immediately after each confirmed point.
 * - Continue prompting until the user cancels the command.
 * - Point display is controlled by the current `PDMODE` and `PDSIZE`.
 */
export class AcApPointCmd extends AcEdCommand {
  constructor() {
    super()
    this.mode = AcEdOpenMode.Write
  }

  async execute(context: AcApContext) {
    while (true) {
      const pointPrompt = new AcEdPromptPointOptions(
        AcApI18n.t('jig.point.point')
      )
      pointPrompt.jig = new AcApPointJig(context.view)
      const pointResult =
        await AcApDocManager.instance.editor.getPoint(pointPrompt)

      if (pointResult.status !== AcEdPromptStatus.OK || !pointResult.value) {
        return
      }

      const point = new AcDbPoint()
      point.position = new AcGePoint3d(pointResult.value)
      context.doc.database.tables.blockTable.modelSpace.appendEntity(point)
      // entityAppended is deferred until the command's undo transaction
      // commits; publish now so continuous POINT shows each marker at once.
      context.view.addEntity(point)
    }
  }
}
