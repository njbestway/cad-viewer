import {
  AcDb2dPolyline,
  AcDbBlockReference,
  AcDbBlockTableRecord,
  acdbGetBlockReferenceSpatialFilter,
  AcDbPolyline,
  acdbRemoveBlockReferenceSpatialFilter,
  acdbSetBlockReferenceSpatialFilter,
  acdbSetBlockReferenceSpatialFilterEnabled,
  AcGeMatrix3d,
  AcGePoint2d,
  AcGePoint3d,
  type AcGePoint3dLike
} from '@mlightcad/data-model'

import { AcApContext, AcApDocManager } from '../../app/index.js'
import {
  AcEdCommand,
  AcEdOpenMode,
  AcEdPromptDistanceOptions,
  AcEdPromptEntityOptions,
  AcEdPromptKeywordOptions,
  AcEdPromptPointOptions,
  AcEdPromptSelectionOptions,
  AcEdPromptStatus
} from '../../editor/index.js'
import { AcApI18n } from '../../i18n/index.js'
import { acapRunDatabaseEdit } from '../../util/AcApDatabaseEdit.js'

type XClipMainAction =
  | 'ON'
  | 'OFF'
  | 'Clipdepth'
  | 'Delete'
  | 'Polyline'
  | 'New'

type XClipBoundaryKind = 'Select' | 'Polygonal' | 'Rectangular'

/**
 * XCLIP — crops the display of selected block references / xrefs to a
 * clipping boundary (AutoCAD-compatible prompts and options).
 *
 * @see https://help.autodesk.com/view/ACD/2024/ENU/?guid=GUID-104EDB9F-F025-4F67-B5C9-B3F174CFE2F3
 */
export class AcApXClipCmd extends AcEdCommand {
  constructor() {
    super()
    this.mode = AcEdOpenMode.Write
  }

  async execute(context: AcApContext) {
    const inserts = await this.pickBlockReferences(context)
    if (!inserts?.length) return
    await this.executeOnInserts(context, inserts)
  }

  /**
   * Runs the XCLIP option loop on an already-resolved insert selection.
   * Used by {@link AcApClipCmd} after CLIP classifies selected objects.
   */
  async executeOnInserts(
    context: AcApContext,
    inserts: AcDbBlockReference[]
  ) {
    if (!inserts.length) return

    const action = await this.promptMainAction()
    if (!action) return

    switch (action) {
      case 'ON':
        this.setEnabled(context, inserts, true)
        break
      case 'OFF':
        this.setEnabled(context, inserts, false)
        break
      case 'Delete':
        this.deleteFilters(context, inserts)
        break
      case 'Polyline':
        this.generatePolylines(context, inserts)
        break
      case 'Clipdepth':
        await this.clipDepth(context, inserts)
        break
      case 'New':
        await this.newBoundary(context, inserts)
        break
    }
  }

  private async pickBlockReferences(
    context: AcApContext
  ): Promise<AcDbBlockReference[] | undefined> {
    const selectionSet = context.view.selectionSet
    let ids = selectionSet.count > 0 ? selectionSet.ids.slice() : undefined

    if (!ids?.length) {
      const opt = new AcEdPromptSelectionOptions(
        AcApI18n.sysCmdPrompt('xclip')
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
    for (const id of ids) {
      const entity = context.doc.database.tables.blockTable.getEntityById(id)
      if (entity instanceof AcDbBlockReference) {
        inserts.push(entity)
      }
    }

    if (inserts.length === 0) {
      AcApDocManager.instance.editor.showMessage(
        AcApI18n.t('jig.xclip.noBlockReference'),
        'warning'
      )
      return undefined
    }
    return inserts
  }

  private async promptMainAction(): Promise<XClipMainAction | undefined> {
    const opt = new AcEdPromptKeywordOptions(
      AcApI18n.t('jig.xclip.clippingOption')
    )
    opt.allowNone = true
    const byGlobal = new Map<string, XClipMainAction>()
    for (const key of [
      'on',
      'off',
      'clipdepth',
      'delete',
      'polyline',
      'new'
    ] as const) {
      const global = AcApI18n.t(`jig.xclip.keywords.${key}.global`)
      const kw = opt.keywords.add(
        AcApI18n.t(`jig.xclip.keywords.${key}.display`),
        global,
        AcApI18n.t(`jig.xclip.keywords.${key}.local`)
      )
      byGlobal.set(global, this.mainActionFromKey(key))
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

  private mainActionFromKey(
    key: 'on' | 'off' | 'clipdepth' | 'delete' | 'polyline' | 'new'
  ): XClipMainAction {
    switch (key) {
      case 'on':
        return 'ON'
      case 'off':
        return 'OFF'
      case 'clipdepth':
        return 'Clipdepth'
      case 'delete':
        return 'Delete'
      case 'polyline':
        return 'Polyline'
      case 'new':
        return 'New'
    }
  }

  private setEnabled(
    context: AcApContext,
    inserts: AcDbBlockReference[],
    enabled: boolean
  ) {
    let changed = 0
    acapRunDatabaseEdit(context.doc.database, 'XCLIP', () => {
      for (const insert of inserts) {
        if (acdbSetBlockReferenceSpatialFilterEnabled(insert, enabled)) {
          changed++
        }
      }
    })
    if (changed === 0) {
      AcApDocManager.instance.editor.showMessage(
        AcApI18n.t('jig.xclip.noClippingBoundary'),
        'warning'
      )
      return
    }
    this.refreshInserts(context, inserts)
  }

  private deleteFilters(
    context: AcApContext,
    inserts: AcDbBlockReference[]
  ) {
    let changed = 0
    acapRunDatabaseEdit(context.doc.database, 'XCLIP', () => {
      for (const insert of inserts) {
        if (acdbRemoveBlockReferenceSpatialFilter(insert)) changed++
      }
    })
    if (changed === 0) {
      AcApDocManager.instance.editor.showMessage(
        AcApI18n.t('jig.xclip.noClippingBoundary'),
        'warning'
      )
      return
    }
    this.refreshInserts(context, inserts)
  }

  private generatePolylines(
    context: AcApContext,
    inserts: AcDbBlockReference[]
  ) {
    const db = context.doc.database
    const blockTable = db.tables.blockTable
    let created = 0
    acapRunDatabaseEdit(db, 'XCLIP', () => {
      for (const insert of inserts) {
        const filter = acdbGetBlockReferenceSpatialFilter(insert)
        if (!filter || filter.boundaryVertices.length < 2) continue
        // Match acdbSetBlockReferenceSpatialFilter: WCS = extrusion · OCS
        // blockTransform (blockTransform alone is wrong for extruded/mirrored).
        const fullInsert = acapXClipFullInsertTransform(insert)
        const pts = filter.getBoundaryPointsInWcs(fullInsert)
        if (pts.length < 2) continue

        const pline = new AcDbPolyline()
        for (let i = 0; i < pts.length; i++) {
          pline.addVertexAt(i, new AcGePoint2d(pts[i].x, pts[i].y))
        }
        pline.closed = true
        // Append into the INSERT's owner space (paper-space inserts must not
        // land in model space).
        const owner = acapXClipResolveOwnerSpace(blockTable, insert.ownerId)
        owner.appendEntity(pline)
        context.view.addEntity(pline)
        created++
      }
    })
    if (created === 0) {
      AcApDocManager.instance.editor.showMessage(
        AcApI18n.t('jig.xclip.noClippingBoundary'),
        'warning'
      )
    }
  }

  private async clipDepth(
    context: AcApContext,
    inserts: AcDbBlockReference[]
  ) {
    const withFilter = inserts.filter(i => acdbGetBlockReferenceSpatialFilter(i))
    if (withFilter.length === 0) {
      AcApDocManager.instance.editor.showMessage(
        AcApI18n.t('jig.xclip.noClippingBoundary'),
        'warning'
      )
      return
    }

    const front = await this.promptClipPlane(
      AcApI18n.t('jig.xclip.frontClipPoint')
    )
    if (front === 'cancel') return
    if (front === 'remove') {
      acapRunDatabaseEdit(context.doc.database, 'XCLIP', () => {
        for (const insert of withFilter) {
          const filter = acdbGetBlockReferenceSpatialFilter(insert)
          if (!filter) continue
          filter.frontClippingEnabled = false
          filter.frontClippingDistance = 0
          filter.backClippingEnabled = false
          filter.backClippingDistance = 0
        }
      })
      this.refreshInserts(context, withFilter)
      return
    }

    const back = await this.promptClipPlane(
      AcApI18n.t('jig.xclip.backClipPoint'),
      /* allowRemove */ false
    )
    if (back === 'cancel' || back === 'remove') return

    acapRunDatabaseEdit(context.doc.database, 'XCLIP', () => {
      for (const insert of withFilter) {
        const filter = acdbGetBlockReferenceSpatialFilter(insert)
        if (!filter) continue
        filter.frontClippingEnabled = true
        filter.frontClippingDistance = front
        filter.backClippingEnabled = true
        filter.backClippingDistance = back
      }
    })
    // Front/back distances are stored on the filter; the 2D renderer does not
    // apply Z clip planes yet.
    this.refreshInserts(context, withFilter)
  }

  private async promptClipPlane(
    message: string,
    allowRemove = true
  ): Promise<number | 'remove' | 'cancel'> {
    const pointOpt = new AcEdPromptPointOptions(message)
    if (allowRemove) {
      pointOpt.keywords.add(
        AcApI18n.t('jig.xclip.keywords.distance.display'),
        AcApI18n.t('jig.xclip.keywords.distance.global'),
        AcApI18n.t('jig.xclip.keywords.distance.local')
      )
      pointOpt.keywords.add(
        AcApI18n.t('jig.xclip.keywords.remove.display'),
        AcApI18n.t('jig.xclip.keywords.remove.global'),
        AcApI18n.t('jig.xclip.keywords.remove.local')
      )
    } else {
      pointOpt.keywords.add(
        AcApI18n.t('jig.xclip.keywords.distance.display'),
        AcApI18n.t('jig.xclip.keywords.distance.global'),
        AcApI18n.t('jig.xclip.keywords.distance.local')
      )
    }

    const pointResult =
      await AcApDocManager.instance.editor.getPoint(pointOpt)
    if (pointResult.status === AcEdPromptStatus.Keyword) {
      const key = (pointResult.stringResult ?? '').toUpperCase()
      if (key === 'REMOVE' || key === 'R') return 'remove'
      if (key === 'DISTANCE' || key === 'D') {
        const distOpt = new AcEdPromptDistanceOptions(
          AcApI18n.t('jig.xclip.clipDistance')
        )
        const distResult =
          await AcApDocManager.instance.editor.getDistance(distOpt)
        if (
          distResult.status !== AcEdPromptStatus.OK ||
          distResult.value == null
        ) {
          return 'cancel'
        }
        return distResult.value
      }
      return 'cancel'
    }
    if (
      pointResult.status !== AcEdPromptStatus.OK ||
      !pointResult.value
    ) {
      return 'cancel'
    }
    // Point: use Z as the clip-plane distance (AutoCAD applies depth parallel
    // to the clip boundary regardless of UCS).
    return pointResult.value.z
  }

  private async newBoundary(
    context: AcApContext,
    inserts: AcDbBlockReference[]
  ) {
    const hasOld = inserts.some(i => acdbGetBlockReferenceSpatialFilter(i))
    if (hasOld) {
      const replace = await this.promptYesNo(
        AcApI18n.t('jig.xclip.deleteOldBoundary'),
        true
      )
      if (replace === undefined) return
      if (!replace) return
    }

    let inverted = false
    let kind: XClipBoundaryKind | undefined
    for (;;) {
      const modeKey = inverted ? 'insideMode' : 'outsideMode'
      const opt = new AcEdPromptKeywordOptions(
        AcApI18n.t(`jig.xclip.${modeKey}`)
      )
      opt.allowNone = true
      const byGlobal = new Map<string, XClipBoundaryKind | 'Invert'>()
      for (const key of [
        'select',
        'polygonal',
        'rectangular',
        'invert'
      ] as const) {
        const global = AcApI18n.t(`jig.xclip.keywords.${key}.global`)
        const kw = opt.keywords.add(
          AcApI18n.t(`jig.xclip.keywords.${key}.display`),
          global,
          AcApI18n.t(`jig.xclip.keywords.${key}.local`)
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

    let vertices: AcGePoint2d[] | undefined
    if (kind === 'Rectangular') {
      vertices = await this.promptRectangle()
    } else if (kind === 'Polygonal') {
      vertices = await this.promptPolygon()
    } else {
      vertices = await this.promptSelectPolyline(context)
    }
    if (!vertices || vertices.length < 2) return

    acapRunDatabaseEdit(context.doc.database, 'XCLIP', () => {
      for (const insert of inserts) {
        acdbSetBlockReferenceSpatialFilter(insert, {
          vertices,
          enabled: true,
          inverted,
          frontClipDistance: null,
          backClipDistance: null
        })
      }
    })
    this.refreshInserts(context, inserts)
  }

  private async promptRectangle(): Promise<AcGePoint2d[] | undefined> {
    const firstOpt = new AcEdPromptPointOptions(
      AcApI18n.t('jig.xclip.firstCorner')
    )
    const first = await AcApDocManager.instance.editor.getPoint(firstOpt)
    if (first.status !== AcEdPromptStatus.OK || !first.value) return undefined

    const secondOpt = new AcEdPromptPointOptions(
      AcApI18n.t('jig.xclip.oppositeCorner')
    )
    secondOpt.useBasePoint = true
    secondOpt.basePoint = new AcGePoint3d(first.value)
    secondOpt.useDashedLine = true
    const second = await AcApDocManager.instance.editor.getPoint(secondOpt)
    if (second.status !== AcEdPromptStatus.OK || !second.value) return undefined

    const verts = acapXClipRectangleVertices(first.value, second.value)
    if (!verts) {
      AcApDocManager.instance.editor.showMessage(
        AcApI18n.t('jig.xclip.invalidRectangle'),
        'warning'
      )
      return undefined
    }
    return verts
  }

  private async promptPolygon(): Promise<AcGePoint2d[] | undefined> {
    const points: AcGePoint3dLike[] = []
    const firstOpt = new AcEdPromptPointOptions(
      AcApI18n.t('jig.xclip.firstPoint')
    )
    const first = await AcApDocManager.instance.editor.getPoint(firstOpt)
    if (first.status !== AcEdPromptStatus.OK || !first.value) return undefined
    points.push(first.value)

    for (;;) {
      const nextOpt = new AcEdPromptPointOptions(
        points.length < 3
          ? AcApI18n.t('jig.xclip.nextPoint')
          : AcApI18n.t('jig.xclip.nextPointOrEnter')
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
        AcApI18n.t('jig.xclip.needThreePoints'),
        'warning'
      )
      return undefined
    }
    return points.map(p => new AcGePoint2d(p.x, p.y))
  }

  private async promptSelectPolyline(
    context: AcApContext
  ): Promise<AcGePoint2d[] | undefined> {
    const opt = new AcEdPromptEntityOptions(
      AcApI18n.t('jig.xclip.selectPolyline')
    )
    opt.addAllowedClass('Polyline')
    opt.addAllowedClass('2dPolyline')
    opt.setRejectMessage(AcApI18n.t('jig.xclip.rejectPolyline'))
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
        AcApI18n.t('jig.xclip.rejectPolyline'),
        'warning'
      )
      return undefined
    }

    const extracted = acapXClipVerticesFromPolyline(entity)
    if (!extracted) {
      AcApDocManager.instance.editor.showMessage(
        AcApI18n.t('jig.xclip.invalidPolyline'),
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
      AcApI18n.t('jig.xclip.keywords.yes.display'),
      AcApI18n.t('jig.xclip.keywords.yes.global'),
      AcApI18n.t('jig.xclip.keywords.yes.local')
    )
    const no = opt.keywords.add(
      AcApI18n.t('jig.xclip.keywords.no.display'),
      AcApI18n.t('jig.xclip.keywords.no.global'),
      AcApI18n.t('jig.xclip.keywords.no.local')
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
    if (global === AcApI18n.t('jig.xclip.keywords.yes.global')) return true
    if (global === AcApI18n.t('jig.xclip.keywords.no.global')) return false
    return defaultYes
  }

  private refreshInserts(
    context: AcApContext,
    inserts: AcDbBlockReference[]
  ) {
    for (const insert of inserts) {
      context.view.removeEntity(insert)
      context.view.addEntity(insert)
    }
  }
}

/**
 * Full INSERT transform matching {@link acdbSetBlockReferenceSpatialFilter}:
 * `extrusion(normal) · blockTransform`.
 */
export function acapXClipFullInsertTransform(
  insert: AcDbBlockReference
): AcGeMatrix3d {
  const extrusion = new AcGeMatrix3d().setFromExtrusionDirection(insert.normal)
  return new AcGeMatrix3d().multiplyMatrices(extrusion, insert.blockTransform)
}

/**
 * Resolves the block table record that owns an INSERT, falling back to model
 * space when the owner id is missing or not a BTR.
 */
export function acapXClipResolveOwnerSpace(
  blockTable: {
    getIdAt: (id: string) => AcDbBlockTableRecord | undefined
    modelSpace: AcDbBlockTableRecord
  },
  ownerId: string | undefined
): AcDbBlockTableRecord {
  return (
    (ownerId ? blockTable.getIdAt(ownerId) : undefined) ?? blockTable.modelSpace
  )
}

/**
 * Builds a 2-point rectangular XCLIP boundary from opposite corners.
 * Returns `undefined` when the corners define a zero-area rectangle.
 */
export function acapXClipRectangleVertices(
  first: AcGePoint3dLike,
  second: AcGePoint3dLike
): AcGePoint2d[] | undefined {
  const minX = Math.min(first.x, second.x)
  const minY = Math.min(first.y, second.y)
  const maxX = Math.max(first.x, second.x)
  const maxY = Math.max(first.y, second.y)
  if (maxX - minX < 1e-10 || maxY - minY < 1e-10) return undefined
  return [new AcGePoint2d(minX, minY), new AcGePoint2d(maxX, maxY)]
}

type AcApXClipBoundaryPolyline = AcDbPolyline | AcDb2dPolyline

/**
 * Extracts straight-segment polyline vertices suitable for an XCLIP boundary.
 * Requires a closed polyline with at least three vertices and no arc bulges
 * (AutoCAD XCLIP Select).
 */
export function acapXClipVerticesFromPolyline(
  polyline: AcApXClipBoundaryPolyline
): AcGePoint2d[] | undefined {
  if (!polyline.closed) return undefined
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
