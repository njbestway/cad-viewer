import {
  type AcApContext,
  AcApDocManager,
  AcEdCommand,
  AcEdOpenMode,
  AcEdPromptKeywordOptions,
  AcEdPromptPointOptions,
  AcEdPromptSelectionOptions,
  AcEdPromptStatus
} from '@mlightcad/cad-simple-viewer'
import { AcGePoint3d, type AcGePoint3dLike } from '@mlightcad/data-model'

import { alignmentMatrix } from '../composable/useModifyGeometry'
import { i18n } from '../locale'

const t = (key: string, params?: Record<string, unknown>) =>
  params ? i18n.global.t(key, params) : i18n.global.t(key)

/**
 * `ALIGN` — move/rotate/(optionally) scale selected objects by mapping one or
 * two source point pairs onto destination pairs. One pair translates only;
 * two pairs add rotation and ask whether to scale by the pair-length ratio
 * (AutoCAD 2D behavior; the 3D third-pair variant is out of scope). The whole
 * transform runs inside the command transaction as one undo step.
 */
export class AcApAlignCmd extends AcEdCommand {
  constructor() {
    super()
    this.mode = AcEdOpenMode.Write
  }

  async execute(context: AcApContext) {
    if (context.doc.openMode < AcEdOpenMode.Write) {
      this.showMessage(t('command.ACAD.align.writeRequired'), 'warning')
      return
    }
    const editor = AcApDocManager.instance.editor

    const selectOptions = new AcEdPromptSelectionOptions(
      t('command.ACAD.align.promptSelect')
    )
    const selection = await editor.getSelection(selectOptions)
    if (
      selection.status !== AcEdPromptStatus.OK ||
      !selection.value ||
      selection.value.count === 0
    ) {
      return
    }
    const ids = selection.value.ids

    const src1 = await this.promptPoint('promptSrc1')
    if (!src1) return
    const dst1 = await this.promptPoint('promptDst1', src1)
    if (!dst1) return
    const src2 = await this.promptPoint('promptSrc2', src1, true)
    let dst2: AcGePoint3dLike | undefined
    if (src2) {
      dst2 = await this.promptPoint('promptDst2', dst1, true)
      if (!dst2) return
    }

    // Single pair: pure translation (equal dummy second pair keeps angle 0).
    let scale = false
    if (src2 && dst2) {
      scale = await this.promptScale()
    }
    const s2 = src2 ?? { x: src1.x + 1, y: src1.y, z: src1.z ?? 0 }
    const d2 = dst2 ?? { x: dst1.x + 1, y: dst1.y, z: dst1.z ?? 0 }
    const matrix = alignmentMatrix(src1, s2, dst1, d2, scale)
    if (!matrix) {
      this.showMessage(t('command.ACAD.align.degenerate'), 'warning')
      return
    }

    const entityService = AcApDocManager.instance.curDocument.entityService
    entityService.transformEntities(
      entityService.getEntitiesByIds(ids),
      matrix
    )
    context.view.selectionSet.clear()
    this.showMessage(t('command.ACAD.align.done'), 'success')
  }

  /** Point prompt with an optional rubber-band base point and ENTER escape. */
  private async promptPoint(
    key: string,
    base?: AcGePoint3dLike,
    allowNone = false
  ): Promise<AcGePoint3dLike | undefined> {
    const options = new AcEdPromptPointOptions(t(`command.ACAD.align.${key}`))
    options.allowNone = allowNone
    if (base) {
      options.basePoint = new AcGePoint3d(base.x, base.y, base.z ?? 0)
      options.useBasePoint = true
    }
    const result = await AcApDocManager.instance.editor.getPoint(options)
    if (result.status !== AcEdPromptStatus.OK || !result.value) return undefined
    return result.value
  }

  /** Yes/No keyword prompt for scaling with two alignment pairs. */
  private async promptScale(): Promise<boolean> {
    const options = new AcEdPromptKeywordOptions(
      t('command.ACAD.align.promptScale')
    )
    options.keywords.add(
      t('command.ACAD.align.yes'),
      'Yes',
      t('command.ACAD.align.yes')
    )
    options.keywords.add(
      t('command.ACAD.align.no'),
      'No',
      t('command.ACAD.align.no')
    )
    const result = await AcApDocManager.instance.editor.getKeywords(options)
    return (
      result.status === AcEdPromptStatus.Keyword &&
      result.stringResult?.toLowerCase() === 'yes'
    )
  }
}