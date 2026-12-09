import {
  type AcApContext,
  AcApDocManager,
  AcApHatchCmd,
  AcEdOpenMode,
  AcEdPromptPointOptions,
  AcEdPromptStatus
} from '@mlightcad/cad-simple-viewer'
import {
  AcDbBlockTableRecord,
  AcDbPolyline,
  AcGeCircArc2d,
  AcGeLoop2d,
  type AcGeLoop2dType,
  AcGePoint2d
} from '@mlightcad/data-model'

import { i18n } from '../locale'

const t = (key: string, params?: Record<string, unknown>) =>
  params ? i18n.global.t(key, params) : i18n.global.t(key)

/**
 * `BOUNDARY` — create closed polylines from the area enclosing an internal
 * pick point. Reuses the HATCH pick-point boundary engine (loop collection,
 * containment hierarchy and seed resolution) and the loop→polyline converter,
 * so islands become separate closed polylines just like AutoCAD.
 *
 * Pick points repeatedly; ENTER ends the command, ESC cancels. Each created
 * polyline is appended within the command transaction (one undo group) and
 * published to the view immediately.
 */
export class AcApBoundaryCmd extends AcApHatchCmd {
  async execute(context: AcApContext) {
    if (context.doc.openMode < AcEdOpenMode.Write) {
      this.showMessage(t('command.ACAD.boundary.writeRequired'), 'warning')
      return
    }
    const db = context.doc.database
    const space = db.getObjectById(db.currentSpaceId)
    if (!(space instanceof AcDbBlockTableRecord)) return
    const editor = AcApDocManager.instance.editor

    // Boundary candidates are resolved lazily per seed through the HATCH
    // spatial index. Collecting the whole drawing up front (the previous
    // behavior) blocked for minutes on plans with tens of thousands of
    // boundary edges before the first prompt appeared.
    this.beginSession()
    try {
      if (this.acquireBoundaryIndex(context).entityCount === 0) {
        this.showMessage(t('command.ACAD.boundary.noBoundary'), 'warning')
        return
      }

      let created = 0
      while (true) {
        const options = new AcEdPromptPointOptions(
          t('command.ACAD.boundary.promptPoint')
        )
        options.allowNone = true
        const result = await editor.getPoint(options)
        if (result.status === AcEdPromptStatus.None) break
        if (result.status !== AcEdPromptStatus.OK || !result.value) return

        const resolution = this.resolveLoopsNearby(context, result.value)
        if (
          resolution.status === 'tooComplex' ||
          resolution.status === 'innerUnresolved'
        ) {
          // Report the real cause instead of "no boundary": the region exists
          // but could not be resolved from a pick point.
          this.showPickPointFallback(resolution.status)
          continue
        }
        if (resolution.status !== 'found' || resolution.loops.length === 0) {
          this.showMessage(t('command.ACAD.boundary.noBoundary'), 'warning')
          continue
        }
        for (const loop of resolution.loops) {
          const polyline = this.createPolylineFromLoop(loop)
          if (!polyline) continue
          space.appendEntity(polyline)
          // entityAppended is deferred to commit; publish now for live feedback.
          context.view.addEntity(polyline)
          created++
        }
      }

      if (created > 0) {
        this.showMessage(
          t('command.ACAD.boundary.done', { count: created }),
          'success'
        )
      }
    } finally {
      // Releases the per-session boundary index. Session hatches stay empty
      // here (polylines are appended directly), so nothing is discarded.
      this.finishSession(context)
    }
  }

  /**
   * Extends the HATCH loop→polyline converter with full-circle support. A
   * circle arrives as a single closed arc edge; the base converter emits only
   * one vertex (start point + bulge) and rejects it for having fewer than two
   * vertices, so circular regions would silently produce no boundary. Model
   * the circle as two semicircular segments (bulge ±1) instead.
   */
  protected override createPolylineFromLoop(
    loop: AcGeLoop2dType
  ): AcDbPolyline | undefined {
    const polyline = super.createPolylineFromLoop(loop)
    if (polyline) return polyline
    if (loop instanceof AcGeLoop2d && loop.numberOfEdges === 1) {
      const curve = loop.curves[0]
      if (curve instanceof AcGeCircArc2d && curve.closed) {
        const { x, y } = curve.center
        const radius = curve.radius
        const bulge = curve.clockwise ? -1 : 1
        const circle = new AcDbPolyline()
        circle.closed = true
        circle.addVertexAt(0, new AcGePoint2d(x + radius, y), bulge)
        circle.addVertexAt(1, new AcGePoint2d(x - radius, y), bulge)
        return circle
      }
    }
    return undefined
  }
}
