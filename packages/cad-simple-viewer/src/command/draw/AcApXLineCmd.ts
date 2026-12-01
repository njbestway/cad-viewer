import {
  AcDbLine,
  AcGePoint3d,
  AcGePoint3dLike,
  AcGeTol
} from '@mlightcad/data-model'

import { AcApContext, AcApDocManager } from '../../app/index.js'
import {
  AcEdBaseView,
  AcEdCommand,
  AcEdOpenMode,
  AcEdPreviewJig,
  AcEdPromptDoubleOptions,
  AcEdPromptPointOptions,
  AcEdPromptStatus
} from '../../editor/index.js'
import { AcApI18n } from '../../i18n/index.js'

const ACAP_XLINE_HALF_LENGTH = 1_000_000

type XLineMode = 'point' | 'hor' | 'ver' | 'ang'

/**
 * Live construction-line preview mirroring the committed finite-line
 * fallback: either a fixed direction through the cursor (Hor/Ver/Ang) or
 * the direction from a fixed start point to the cursor (two-point branch).
 */
class AcApXLineJig extends AcEdPreviewJig<AcGePoint3dLike> {
  private readonly _line: AcDbLine
  private readonly _start?: AcGePoint3d
  private readonly _direction?: AcGePoint3dLike
  private _updated = false

  constructor(
    view: AcEdBaseView,
    options: { start?: AcGePoint3dLike; direction?: AcGePoint3dLike }
  ) {
    super(view)
    this._start = options.start ? new AcGePoint3d(options.start) : undefined
    this._direction = options.direction
    this._line = new AcDbLine(new AcGePoint3d(), new AcGePoint3d())
  }

  get entity() {
    return this._line
  }

  update(cursor: AcGePoint3dLike) {
    const through = this._direction ? cursor : this._start
    if (!through) return
    const direction = this._direction ?? {
      x: cursor.x - through.x,
      y: cursor.y - through.y,
      z: cursor.z - through.z
    }
    const length = Math.sqrt(
      direction.x * direction.x +
        direction.y * direction.y +
        direction.z * direction.z
    )
    if (!AcGeTol.isPositive(length)) return
    const unit = {
      x: direction.x / length,
      y: direction.y / length,
      z: direction.z / length
    }
    this._line.startPoint = new AcGePoint3d(
      through.x - unit.x * ACAP_XLINE_HALF_LENGTH,
      through.y - unit.y * ACAP_XLINE_HALF_LENGTH,
      through.z - unit.z * ACAP_XLINE_HALF_LENGTH
    )
    this._line.endPoint = new AcGePoint3d(
      through.x + unit.x * ACAP_XLINE_HALF_LENGTH,
      through.y + unit.y * ACAP_XLINE_HALF_LENGTH,
      through.z + unit.z * ACAP_XLINE_HALF_LENGTH
    )
    this._updated = true
  }

  override render() {
    // Nothing to show before the first cursor sample.
    if (this._updated) super.render()
  }
}

/**
 * Command to create AutoCAD-style construction lines.
 *
 * This implementation supports the core XLINE branches:
 * - `Point`: two-point definition.
 * - `Hor`: horizontal xline through a point.
 * - `Ver`: vertical xline through a point.
 * - `Ang`: xline at a user-specified angle through a point.
 */
export class AcApXLineCmd extends AcEdCommand {
  constructor() {
    super()
    this.mode = AcEdOpenMode.Write
  }

  async execute(context: AcApContext) {
    let currentMode: XLineMode = 'point'

    while (true) {
      const startPrompt = new AcEdPromptPointOptions(
        AcApI18n.t('jig.xline.firstPointOrOptions')
      )
      startPrompt.keywords.add(
        AcApI18n.t('jig.xline.keywords.hor.display'),
        AcApI18n.t('jig.xline.keywords.hor.global'),
        AcApI18n.t('jig.xline.keywords.hor.local')
      )
      startPrompt.keywords.add(
        AcApI18n.t('jig.xline.keywords.ver.display'),
        AcApI18n.t('jig.xline.keywords.ver.global'),
        AcApI18n.t('jig.xline.keywords.ver.local')
      )
      startPrompt.keywords.add(
        AcApI18n.t('jig.xline.keywords.ang.display'),
        AcApI18n.t('jig.xline.keywords.ang.global'),
        AcApI18n.t('jig.xline.keywords.ang.local')
      )
      const startResult =
        await AcApDocManager.instance.editor.getPoint(startPrompt)
      if (startResult.status === AcEdPromptStatus.Keyword) {
        if (startResult.stringResult === 'Hor') {
          currentMode = 'hor'
        } else if (startResult.stringResult === 'Ver') {
          currentMode = 'ver'
        } else if (startResult.stringResult === 'Ang') {
          currentMode = 'ang'
        }
      } else if (
        startResult.status === AcEdPromptStatus.OK &&
        startResult.value
      ) {
        currentMode = 'point'
        const secondPrompt = new AcEdPromptPointOptions(
          AcApI18n.t('jig.xline.secondPoint')
        )
        secondPrompt.useBasePoint = true
        secondPrompt.useDashedLine = true
        secondPrompt.basePoint = new AcGePoint3d(startResult.value)
        secondPrompt.jig = new AcApXLineJig(context.view, {
          start: startResult.value
        })
        const secondResult =
          await AcApDocManager.instance.editor.getPoint(secondPrompt)
        if (secondResult.status !== AcEdPromptStatus.OK || !secondResult.value)
          return

        const direction = {
          x: secondResult.value.x - startResult.value.x,
          y: secondResult.value.y - startResult.value.y,
          z: secondResult.value.z - startResult.value.z
        }
        if (!this.appendFiniteXLine(context, startResult.value, direction)) {
          this.showMessage(AcApI18n.t('jig.xline.invalidDirection'), 'warning')
        }
        continue
      } else {
        return
      }

      if (currentMode === 'hor') {
        const throughPrompt = new AcEdPromptPointOptions(
          AcApI18n.t('jig.xline.throughPoint')
        )
        throughPrompt.jig = new AcApXLineJig(context.view, {
          direction: { x: 1, y: 0, z: 0 }
        })
        const throughResult =
          await AcApDocManager.instance.editor.getPoint(throughPrompt)
        if (
          throughResult.status !== AcEdPromptStatus.OK ||
          !throughResult.value
        )
          return
        this.appendFiniteXLine(context, throughResult.value, {
          x: 1,
          y: 0,
          z: 0
        })
        continue
      }
      if (currentMode === 'ver') {
        const throughPrompt = new AcEdPromptPointOptions(
          AcApI18n.t('jig.xline.throughPoint')
        )
        throughPrompt.jig = new AcApXLineJig(context.view, {
          direction: { x: 0, y: 1, z: 0 }
        })
        const throughResult =
          await AcApDocManager.instance.editor.getPoint(throughPrompt)
        if (
          throughResult.status !== AcEdPromptStatus.OK ||
          !throughResult.value
        )
          return
        this.appendFiniteXLine(context, throughResult.value, {
          x: 0,
          y: 1,
          z: 0
        })
        continue
      }

      const anglePrompt = new AcEdPromptDoubleOptions(
        AcApI18n.t('jig.xline.angle')
      )
      const angleResult =
        await AcApDocManager.instance.editor.getDouble(anglePrompt)
      if (
        angleResult.status !== AcEdPromptStatus.OK ||
        angleResult.value == null
      )
        return

      const angleRad = (angleResult.value * Math.PI) / 180
      const throughPrompt = new AcEdPromptPointOptions(
        AcApI18n.t('jig.xline.throughPoint')
      )
      throughPrompt.jig = new AcApXLineJig(context.view, {
        direction: { x: Math.cos(angleRad), y: Math.sin(angleRad), z: 0 }
      })
      const throughResult =
        await AcApDocManager.instance.editor.getPoint(throughPrompt)
      if (throughResult.status !== AcEdPromptStatus.OK || !throughResult.value)
        return

      this.appendFiniteXLine(context, throughResult.value, {
        x: Math.cos(angleRad),
        y: Math.sin(angleRad),
        z: 0
      })
    }
  }

  /**
   * Creates one long finite line to mimic an infinite construction line.
   *
   * The underlying viewer already understands infinite entities, but this
   * fallback keeps XLINE behavior stable without relying on runtime-specific
   * infinite-entity constructors.
   */
  private appendFiniteXLine(
    context: AcApContext,
    throughPoint: AcGePoint3dLike,
    direction: AcGePoint3dLike
  ) {
    const unit = this.normalizeDirection(direction)
    if (!unit) return false

    const start = new AcGePoint3d(
      throughPoint.x - unit.x * ACAP_XLINE_HALF_LENGTH,
      throughPoint.y - unit.y * ACAP_XLINE_HALF_LENGTH,
      throughPoint.z - unit.z * ACAP_XLINE_HALF_LENGTH
    )
    const end = new AcGePoint3d(
      throughPoint.x + unit.x * ACAP_XLINE_HALF_LENGTH,
      throughPoint.y + unit.y * ACAP_XLINE_HALF_LENGTH,
      throughPoint.z + unit.z * ACAP_XLINE_HALF_LENGTH
    )
    const line = new AcDbLine(start, end)
    context.doc.database.tables.blockTable.modelSpace.appendEntity(line)
    // entityAppended is deferred until the command's undo transaction
    // commits; publish now so the construction line shows while XLINE
    // keeps prompting.
    context.view.addEntity(line)
    return true
  }

  private normalizeDirection(vector: AcGePoint3dLike) {
    const length = Math.sqrt(
      vector.x * vector.x + vector.y * vector.y + vector.z * vector.z
    )
    if (!AcGeTol.isPositive(length)) return undefined
    return {
      x: vector.x / length,
      y: vector.y / length,
      z: vector.z / length
    }
  }
}
