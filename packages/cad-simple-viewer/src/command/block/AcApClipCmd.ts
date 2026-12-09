import {
  AcDb2dPolyline,
  AcDbBlockReference,
  AcDbPolyline,
  AcDbRasterImage,
  AcDbRasterImageClipBoundaryType,
  AcDbWipeout,
  AcGePoint2d,
  AcGePoint3d,
  type AcGePoint3dLike
} from '@mlightcad/data-model'

import type { AcApContext } from '../../app/AcApContext.js'
import { AcApDocManager } from '../../app/AcApDocManager.js'
import { AcEdCommand } from '../../editor/command/AcEdCommand.js'
import { AcEdPromptEntityOptions } from '../../editor/input/prompt/AcEdPromptEntityOptions.js'
import { AcEdPromptKeywordOptions } from '../../editor/input/prompt/AcEdPromptKeywordOptions.js'
import { AcEdPromptPointOptions } from '../../editor/input/prompt/AcEdPromptPointOptions.js'
import { AcEdPromptSelectionOptions } from '../../editor/input/prompt/AcEdPromptSelectionOptions.js'
import { AcEdPromptStatus } from '../../editor/input/prompt/AcEdPromptStatus.js'
import { AcEdOpenMode } from '../../editor/view/AcEdOpenMode.js'
import { AcApI18n } from '../../i18n/index.js'
import { acapRunDatabaseEdit } from '../../util/AcApDatabaseEdit.js'

type ClipImageMainAction = 'ON' | 'OFF' | 'Delete' | 'New'
type ClipBoundaryKind = 'Select' | 'Polygonal' | 'Rectangular'

export type AcApClipCmdMode = 'clip' | 'imageclip'

/**
 * CLIP / IMAGECLIP — crops selected images (and, for CLIP, block references /
 * xrefs) to a clipping boundary with AutoCAD-compatible prompts.
 *
 * - CLIP on inserts delegates to {@link AcApXClipCmd}.
 * - CLIP / IMAGECLIP on raster images set `clipBoundary` in normalized image
 *   UV space (0–1), matching `AcDbRasterImage.boundaryPath`.
 *
 * Imports app/editor modules via direct paths (not barrels) and lazy-loads
 * {@link AcApXClipCmd} so registration from {@link AcApDocManager} does not hit
 * a circular-dependency TDZ under Jest CJS.
 *
 * Underlays and viewport clipping are not supported yet.
 *
 * @see https://help.autodesk.com/view/ACD/2024/ENU/?guid=GUID-A8E1834D-2A1F-4C2A-92CF-B6A3424DB1B1
 */
export class AcApClipCmd extends AcEdCommand {
  private readonly _clipMode: AcApClipCmdMode

  constructor(clipMode: AcApClipCmdMode = 'clip') {
    super()
    this.mode = AcEdOpenMode.Write
    this._clipMode = clipMode
  }

  async execute(context: AcApContext) {
    const picked = await this.pickClipTargets(context)
    if (!picked) return

    if (picked.kind === 'insert') {
      const { AcApXClipCmd } = await import('./AcApXClipCmd.js')
      await new AcApXClipCmd().executeOnInserts(context, picked.inserts)
      return
    }

    await this.executeOnImages(context, picked.images)
  }

  private async pickClipTargets(
    context: AcApContext
  ): Promise<
    | { kind: 'insert'; inserts: AcDbBlockReference[] }
    | { kind: 'image'; images: AcDbRasterImage[] }
    | undefined
  > {
    const selectionSet = context.view.selectionSet
    let ids = selectionSet.count > 0 ? selectionSet.ids.slice() : undefined

    if (!ids?.length) {
      const promptKey =
        this._clipMode === 'imageclip' ? 'imageclip' : 'clip'
      const opt = new AcEdPromptSelectionOptions(
        AcApI18n.sysCmdPrompt(promptKey)
      )
      const result = await AcApDocManager.instance.editor.getSelection(opt)
      if (
        result.status !== AcEdPromptStatus.OK ||
        !result.value ||
        result.value.count === 0
      ) {
        return undefined
      }
      ids = result.value.ids
    }

    const inserts: AcDbBlockReference[] = []
    const images: AcDbRasterImage[] = []
    for (const id of ids) {
      const entity = context.doc.database.tables.blockTable.getEntityById(id)
      if (entity instanceof AcDbBlockReference) {
        inserts.push(entity)
      } else if (acapClipIsClipableRasterImage(entity)) {
        images.push(entity)
      }
    }

    if (this._clipMode === 'imageclip') {
      if (images.length === 0) {
        AcApDocManager.instance.editor.showMessage(
          AcApI18n.t('jig.clip.noImage'),
          'warning'
        )
        return undefined
      }
      return { kind: 'image', images }
    }

    if (inserts.length > 0 && images.length > 0) {
      AcApDocManager.instance.editor.showMessage(
        AcApI18n.t('jig.clip.mixedSelection'),
        'warning'
      )
      return undefined
    }

    if (inserts.length > 0) {
      return { kind: 'insert', inserts }
    }
    if (images.length > 0) {
      return { kind: 'image', images }
    }

    AcApDocManager.instance.editor.showMessage(
      AcApI18n.t('jig.clip.noClipableObject'),
      'warning'
    )
    return undefined
  }

  private async executeOnImages(
    context: AcApContext,
    images: AcDbRasterImage[]
  ) {
    const action = await this.promptImageMainAction()
    if (!action) return

    switch (action) {
      case 'ON':
        this.setImagesClipped(context, images, true)
        break
      case 'OFF':
        this.setImagesClipped(context, images, false)
        break
      case 'Delete':
        this.deleteImageClips(context, images)
        break
      case 'New':
        await this.newImageBoundary(context, images)
        break
    }
  }

  private async promptImageMainAction(): Promise<
    ClipImageMainAction | undefined
  > {
    const opt = new AcEdPromptKeywordOptions(
      AcApI18n.t('jig.clip.clippingOption')
    )
    opt.allowNone = true
    const byGlobal = new Map<string, ClipImageMainAction>()
    for (const key of ['on', 'off', 'delete', 'new'] as const) {
      const global = AcApI18n.t(`jig.clip.keywords.${key}.global`)
      const kw = opt.keywords.add(
        AcApI18n.t(`jig.clip.keywords.${key}.display`),
        global,
        AcApI18n.t(`jig.clip.keywords.${key}.local`)
      )
      byGlobal.set(global, this.imageMainActionFromKey(key))
      if (key === 'new') opt.keywords.default = kw
    }

    const result = await AcApDocManager.instance.editor.getKeywords(opt)
    if (result.status === AcEdPromptStatus.None) return 'New'
    if (
      result.status !== AcEdPromptStatus.OK &&
      result.status !== AcEdPromptStatus.Keyword
    ) {
      return undefined
    }
    return byGlobal.get(result.stringResult ?? '')
  }

  private imageMainActionFromKey(
    key: 'on' | 'off' | 'delete' | 'new'
  ): ClipImageMainAction {
    switch (key) {
      case 'on':
        return 'ON'
      case 'off':
        return 'OFF'
      case 'delete':
        return 'Delete'
      case 'new':
        return 'New'
    }
  }

  private setImagesClipped(
    context: AcApContext,
    images: AcDbRasterImage[],
    enabled: boolean
  ) {
    let changed = 0
    acapRunDatabaseEdit(context.doc.database, 'CLIP', () => {
      for (const image of images) {
        if (enabled) {
          // ON needs a retained boundary; empty clips cannot be re-enabled.
          if (image.clipBoundary.length === 0) continue
          image.isClipped = true
          image.isShownClipped = true
        } else {
          // OFF must clear isClipped even when the boundary array is empty.
          if (!image.isClipped) continue
          image.isClipped = false
        }
        changed++
      }
    })
    if (changed === 0) {
      AcApDocManager.instance.editor.showMessage(
        AcApI18n.t('jig.clip.noClippingBoundary'),
        'warning'
      )
      return
    }
    this.refreshImages(context, images)
  }

  private deleteImageClips(
    context: AcApContext,
    images: AcDbRasterImage[]
  ) {
    let changed = 0
    acapRunDatabaseEdit(context.doc.database, 'CLIP', () => {
      for (const image of images) {
        if (image.clipBoundary.length === 0 && !image.isClipped) continue
        image.clipBoundary = []
        image.isClipped = false
        image.isShownClipped = false
        image.clipBoundaryType = AcDbRasterImageClipBoundaryType.Rect
        image.clipMode = 0
        changed++
      }
    })
    if (changed === 0) {
      AcApDocManager.instance.editor.showMessage(
        AcApI18n.t('jig.clip.noClippingBoundary'),
        'warning'
      )
      return
    }
    this.refreshImages(context, images)
  }

  private async newImageBoundary(
    context: AcApContext,
    images: AcDbRasterImage[]
  ) {
    const hasOld = images.some(
      image => image.clipBoundary.length > 0 || image.isClipped
    )
    if (hasOld) {
      const replace = await this.promptYesNo(
        AcApI18n.t('jig.clip.deleteOldBoundary'),
        true
      )
      if (replace === undefined) return
      if (!replace) return
    }

    let inverted = false
    let kind: ClipBoundaryKind | undefined
    for (;;) {
      const modeKey = inverted ? 'insideMode' : 'outsideMode'
      const opt = new AcEdPromptKeywordOptions(
        AcApI18n.t(`jig.clip.${modeKey}`)
      )
      opt.allowNone = true
      const byGlobal = new Map<string, ClipBoundaryKind | 'Invert'>()
      for (const key of [
        'select',
        'polygonal',
        'rectangular',
        'invert'
      ] as const) {
        const global = AcApI18n.t(`jig.clip.keywords.${key}.global`)
        const kw = opt.keywords.add(
          AcApI18n.t(`jig.clip.keywords.${key}.display`),
          global,
          AcApI18n.t(`jig.clip.keywords.${key}.local`)
        )
        byGlobal.set(
          global,
          key === 'invert'
            ? 'Invert'
            : key === 'select'
              ? 'Select'
              : key === 'polygonal'
                ? 'Polygonal'
                : 'Rectangular'
        )
        if (key === 'rectangular') opt.keywords.default = kw
      }

      const result = await AcApDocManager.instance.editor.getKeywords(opt)
      if (result.status === AcEdPromptStatus.None) {
        kind = 'Rectangular'
        break
      }
      if (
        result.status !== AcEdPromptStatus.OK &&
        result.status !== AcEdPromptStatus.Keyword
      ) {
        return
      }
      const choice = byGlobal.get(result.stringResult ?? '')
      if (choice === 'Invert') {
        inverted = !inverted
        continue
      }
      if (!choice) return
      kind = choice
      break
    }

    let wcsVertices: AcGePoint2d[] | undefined
    if (kind === 'Rectangular') {
      wcsVertices = await this.promptRectangleWcs()
    } else if (kind === 'Polygonal') {
      wcsVertices = await this.promptPolygonWcs()
    } else {
      wcsVertices = await this.promptSelectPolylineWcs(context)
    }
    if (!wcsVertices || wcsVertices.length < 2) return

    const clipMode = inverted ? 1 : 0
    const boundaryType =
      kind === 'Rectangular'
        ? AcDbRasterImageClipBoundaryType.Rect
        : AcDbRasterImageClipBoundaryType.Poly

    let applied = 0
    acapRunDatabaseEdit(context.doc.database, 'CLIP', () => {
      for (const image of images) {
        const local =
          kind === 'Rectangular'
            ? acapClipRectangleVerticesInImageSpace(
                image,
                wcsVertices[0],
                wcsVertices[1]
              )
            : acapClipPolygonVerticesInImageSpace(image, wcsVertices)
        if (!local) continue
        image.clipBoundary = local
        image.clipBoundaryType = boundaryType
        image.isClipped = true
        image.isShownClipped = true
        image.clipMode = clipMode
        applied++
      }
    })

    if (applied === 0) {
      AcApDocManager.instance.editor.showMessage(
        AcApI18n.t('jig.clip.invalidBoundary'),
        'warning'
      )
      return
    }
    this.refreshImages(context, images)
  }

  private async promptRectangleWcs(): Promise<AcGePoint2d[] | undefined> {
    const firstOpt = new AcEdPromptPointOptions(
      AcApI18n.t('jig.clip.firstCorner')
    )
    const first = await AcApDocManager.instance.editor.getPoint(firstOpt)
    if (first.status !== AcEdPromptStatus.OK || !first.value) return undefined

    const secondOpt = new AcEdPromptPointOptions(
      AcApI18n.t('jig.clip.oppositeCorner')
    )
    secondOpt.useBasePoint = true
    secondOpt.basePoint = new AcGePoint3d(first.value)
    secondOpt.useDashedLine = true
    const second = await AcApDocManager.instance.editor.getPoint(secondOpt)
    if (second.status !== AcEdPromptStatus.OK || !second.value) return undefined

    if (
      Math.abs(first.value.x - second.value.x) < 1e-10 ||
      Math.abs(first.value.y - second.value.y) < 1e-10
    ) {
      AcApDocManager.instance.editor.showMessage(
        AcApI18n.t('jig.clip.invalidRectangle'),
        'warning'
      )
      return undefined
    }
    // Opposite corners in WCS; converted per image into UV-aligned rects.
    return [
      new AcGePoint2d(first.value.x, first.value.y),
      new AcGePoint2d(second.value.x, second.value.y)
    ]
  }

  private async promptPolygonWcs(): Promise<AcGePoint2d[] | undefined> {
    const points: AcGePoint3dLike[] = []
    const firstOpt = new AcEdPromptPointOptions(
      AcApI18n.t('jig.clip.firstPoint')
    )
    const first = await AcApDocManager.instance.editor.getPoint(firstOpt)
    if (first.status !== AcEdPromptStatus.OK || !first.value) return undefined
    points.push(first.value)

    for (;;) {
      const nextOpt = new AcEdPromptPointOptions(
        points.length < 3
          ? AcApI18n.t('jig.clip.nextPoint')
          : AcApI18n.t('jig.clip.nextPointOrEnter')
      )
      nextOpt.useBasePoint = true
      nextOpt.basePoint = new AcGePoint3d(points[points.length - 1])
      nextOpt.useDashedLine = true
      if (points.length >= 3) {
        nextOpt.allowNone = true
      }
      const next = await AcApDocManager.instance.editor.getPoint(nextOpt)
      if (next.status === AcEdPromptStatus.None) break
      if (next.status !== AcEdPromptStatus.OK || !next.value) {
        return undefined
      }
      points.push(next.value)
    }

    if (points.length < 3) {
      AcApDocManager.instance.editor.showMessage(
        AcApI18n.t('jig.clip.needThreePoints'),
        'warning'
      )
      return undefined
    }
    return points.map(p => new AcGePoint2d(p.x, p.y))
  }

  private async promptSelectPolylineWcs(
    context: AcApContext
  ): Promise<AcGePoint2d[] | undefined> {
    const opt = new AcEdPromptEntityOptions(
      AcApI18n.t('jig.clip.selectPolyline')
    )
    opt.addAllowedClass('Polyline')
    opt.addAllowedClass('2dPolyline')
    opt.setRejectMessage(AcApI18n.t('jig.clip.rejectPolyline'))
    const result = await AcApDocManager.instance.editor.getEntity(opt)
    if (result.status !== AcEdPromptStatus.OK || !result.objectId) {
      return undefined
    }
    const entity = context.doc.database.tables.blockTable.getEntityById(
      result.objectId
    )
    if (
      !(entity instanceof AcDbPolyline) &&
      !(entity instanceof AcDb2dPolyline)
    ) {
      AcApDocManager.instance.editor.showMessage(
        AcApI18n.t('jig.clip.rejectPolyline'),
        'warning'
      )
      return undefined
    }

    const extracted = acapClipVerticesFromPolyline(entity)
    if (!extracted) {
      AcApDocManager.instance.editor.showMessage(
        AcApI18n.t('jig.clip.invalidPolyline'),
        'warning'
      )
      return undefined
    }
    return extracted
  }

  private async promptYesNo(
    message: string,
    defaultYes: boolean
  ): Promise<boolean | undefined> {
    const opt = new AcEdPromptKeywordOptions(message)
    opt.allowNone = true
    const yes = opt.keywords.add(
      AcApI18n.t('jig.clip.keywords.yes.display'),
      AcApI18n.t('jig.clip.keywords.yes.global'),
      AcApI18n.t('jig.clip.keywords.yes.local')
    )
    const no = opt.keywords.add(
      AcApI18n.t('jig.clip.keywords.no.display'),
      AcApI18n.t('jig.clip.keywords.no.global'),
      AcApI18n.t('jig.clip.keywords.no.local')
    )
    opt.keywords.default = defaultYes ? yes : no
    const result = await AcApDocManager.instance.editor.getKeywords(opt)
    if (result.status === AcEdPromptStatus.None) return defaultYes
    if (
      result.status !== AcEdPromptStatus.OK &&
      result.status !== AcEdPromptStatus.Keyword
    ) {
      return undefined
    }
    const global = result.stringResult ?? ''
    if (global === AcApI18n.t('jig.clip.keywords.yes.global')) return true
    if (global === AcApI18n.t('jig.clip.keywords.no.global')) return false
    return defaultYes
  }

  private refreshImages(context: AcApContext, images: AcDbRasterImage[]) {
    for (const image of images) {
      context.view.removeEntity(image)
      context.view.addEntity(image)
    }
  }
}

/**
 * True for raster images that CLIP / IMAGECLIP may crop. Wipeouts extend
 * {@link AcDbRasterImage} but are not IMAGECLIP targets.
 */
export function acapClipIsClipableRasterImage(
  entity: unknown
): entity is AcDbRasterImage {
  return entity instanceof AcDbRasterImage && !(entity instanceof AcDbWipeout)
}

/**
 * Maps a WCS point into the image's normalized UV space (0–1 across the
 * unclipped width/height), accounting for insertion and rotation.
 */
export function acapClipWcsToImageNormalized(
  image: AcDbRasterImage,
  point: { x: number; y: number; z?: number }
): AcGePoint2d | undefined {
  const w = image.width
  const h = image.height
  if (w < 1e-10 || h < 1e-10) return undefined
  const cos = Math.cos(image.rotation)
  const sin = Math.sin(image.rotation)
  const dx = point.x - image.position.x
  const dy = point.y - image.position.y
  const u = dx * cos + dy * sin
  const v = -dx * sin + dy * cos
  return new AcGePoint2d(u / w, v / h)
}

/**
 * Builds a closed rectangular clip polygon in image UV space from two WCS
 * corners. The rectangle is axis-aligned in UV (AutoCAD IMAGECLIP Rectangular).
 */
export function acapClipRectangleVerticesInImageSpace(
  image: AcDbRasterImage,
  firstWcs: { x: number; y: number; z?: number },
  secondWcs: { x: number; y: number; z?: number }
): AcGePoint2d[] | undefined {
  const a = acapClipWcsToImageNormalized(image, firstWcs)
  const b = acapClipWcsToImageNormalized(image, secondWcs)
  if (!a || !b) return undefined
  const minX = Math.min(a.x, b.x)
  const minY = Math.min(a.y, b.y)
  const maxX = Math.max(a.x, b.x)
  const maxY = Math.max(a.y, b.y)
  if (maxX - minX < 1e-10 || maxY - minY < 1e-10) return undefined
  return acapClipEnsureClosedPolygon([
    new AcGePoint2d(minX, minY),
    new AcGePoint2d(maxX, minY),
    new AcGePoint2d(maxX, maxY),
    new AcGePoint2d(minX, maxY)
  ])
}

/**
 * Converts a WCS polygon into a closed image-UV clip boundary (≥4 vertices so
 * `AcDbRasterImage.boundaryPath` applies the clip).
 */
export function acapClipPolygonVerticesInImageSpace(
  image: AcDbRasterImage,
  wcsVertices: readonly { x: number; y: number; z?: number }[]
): AcGePoint2d[] | undefined {
  if (wcsVertices.length < 3) return undefined
  const local: AcGePoint2d[] = []
  for (const p of wcsVertices) {
    const uv = acapClipWcsToImageNormalized(image, p)
    if (!uv) return undefined
    local.push(uv)
  }
  return acapClipEnsureClosedPolygon(local)
}

/**
 * Ensures a clip polygon is closed and has more than three vertices (required
 * by `AcDbRasterImage.boundaryPath`).
 */
export function acapClipEnsureClosedPolygon(
  vertices: AcGePoint2d[]
): AcGePoint2d[] | undefined {
  if (vertices.length < 3) return undefined
  const out = vertices.map(v => new AcGePoint2d(v.x, v.y))
  const first = out[0]
  const last = out[out.length - 1]
  if (
    Math.abs(first.x - last.x) > 1e-10 ||
    Math.abs(first.y - last.y) > 1e-10
  ) {
    out.push(new AcGePoint2d(first.x, first.y))
  }
  // boundaryPath requires length > 3 (closed triangle = 4).
  if (out.length <= 3) return undefined
  return out
}

type AcApClipBoundaryPolyline = AcDbPolyline | AcDb2dPolyline

/**
 * Extracts straight-segment polyline vertices for an image clip boundary.
 * Unlike XCLIP, AutoCAD IMAGECLIP/CLIP allows open polylines.
 */
export function acapClipVerticesFromPolyline(
  polyline: AcApClipBoundaryPolyline
): AcGePoint2d[] | undefined {
  const n = polyline.numberOfVertices
  if (n < 3) return undefined
  for (let i = 0; i < n; i++) {
    if (Math.abs(polyline.getBulgeAt(i)) > 1e-10) return undefined
  }
  const vertices: AcGePoint2d[] = []
  for (let i = 0; i < n; i++) {
    if (polyline instanceof AcDbPolyline) {
      const p = polyline.getPoint3dAt(i)
      vertices.push(new AcGePoint2d(p.x, p.y))
    } else {
      const p = polyline.getPointAt(i)
      vertices.push(new AcGePoint2d(p.x, p.y))
    }
  }
  return vertices
}
