jest.mock('../src/editor/input/ui/AcEdMTextEditor', () => ({
  AcEdMTextEditor: { getActiveInputBox: jest.fn(() => null) }
}))

jest.mock('three/examples/jsm/libs/stats.module', () => ({
  __esModule: true,
  default: class StatsMock {}
}))

import { AcCmEventManager, AcGeBox2d } from '@mlightcad/data-model'

import { AcApZoomCmd } from '../src/command/AcApZoomCmd'
import { AcTrView2d } from '../src/view/AcTrView2d'

describe('Auto saved-view fallback', () => {
  const saved = new AcGeBox2d({ x: 500, y: 500 }, { x: 510, y: 510 })
  const drawing = new AcGeBox2d({ x: 0, y: 0 }, { x: 100, y: 60 })

  beforeEach(() => {
    jest.useFakeTimers()
    jest.spyOn(AcApZoomCmd, 'rememberOriginalView').mockImplementation()
  })

  afterEach(() => {
    jest.clearAllTimers()
    jest.useRealTimers()
    jest.restoreAllMocks()
  })

  function makeView() {
    const view = Object.create(AcTrView2d.prototype) as AcTrView2d
    const scene = { activeLayoutBtrId: 'model' }
    const changed = new AcCmEventManager()
    const layoutView = { events: { viewChanged: changed } }
    const extents = jest.fn<AcGeBox2d | undefined, []>(() => undefined)
    const zoomTo = jest.fn()
    Object.assign(view, {
      _scene: scene,
      _layoutViewManager: { activeLayoutView: layoutView },
      _numOfEntitiesToProcess: 1,
      _pendingGeometryJobs: 0,
      // Workspace-only busy signals folded into `isProcessingEntities`.
      _deferredGeometryQueue: [],
      _deferredGeometryActive: 0,
      _deferredGroupJobs: 0,
      _deferredGlyphJobs: 0,
      _entityUpdateQueue: { isBusy: false },
      _loadingLayouts: new Set(),
      _convertingLayers: new Set(),
      _sceneWork: { isBusy: false },
      getDrawingExtents: extents,
      zoomTo
    })
    return { view, scene, changed, extents, zoomTo }
  }

  it('waits for geometry before falling back', () => {
    const { view, extents, zoomTo } = makeView()
    view.validateAutoSavedModelView(saved)
    extents.mockReturnValue(drawing)
    jest.advanceTimersByTime(300)
    expect(zoomTo).not.toHaveBeenCalled()
    Object.assign(view, { _numOfEntitiesToProcess: 0 })
    jest.advanceTimersByTime(300)
    expect(zoomTo).toHaveBeenCalledWith(drawing)
    expect(AcApZoomCmd.rememberOriginalView).toHaveBeenCalledWith(view, 'model')
  })

  it('does not override a user camera change while loading', () => {
    const { view, changed, extents, zoomTo } = makeView()
    view.validateAutoSavedModelView(saved)
    changed.dispatch(undefined)
    extents.mockReturnValue(drawing)
    Object.assign(view, { _numOfEntitiesToProcess: 0 })
    jest.advanceTimersByTime(300)
    expect(zoomTo).not.toHaveBeenCalled()
  })

  it('does not apply the fallback after a layout switch', () => {
    const { view, scene, extents, zoomTo } = makeView()
    view.validateAutoSavedModelView(saved)
    scene.activeLayoutBtrId = 'paper'
    extents.mockReturnValue(drawing)
    Object.assign(view, { _numOfEntitiesToProcess: 0 })
    jest.advanceTimersByTime(300)
    expect(zoomTo).not.toHaveBeenCalled()
  })

  it('cancelAutoSavedViewValidation stops a pending fit', () => {
    const { view, extents, zoomTo } = makeView()
    view.validateAutoSavedModelView(saved)
    view.cancelAutoSavedViewValidation()
    extents.mockReturnValue(drawing)
    Object.assign(view, { _numOfEntitiesToProcess: 0 })
    jest.advanceTimersByTime(300)
    expect(zoomTo).not.toHaveBeenCalled()
  })

  it('completes initial framing when an idle drawing has no extents', () => {
    const { view, zoomTo } = makeView()
    const complete = jest.fn()
    view.validateAutoSavedModelView(saved, complete)
    Object.assign(view, { _numOfEntitiesToProcess: 0 })
    jest.advanceTimersByTime(300)
    expect(complete).toHaveBeenCalledTimes(1)
    expect(zoomTo).not.toHaveBeenCalled()
  })

  it('does not apply an initial fit after it is aborted', () => {
    const { view, extents, zoomTo } = makeView()
    const abort = new AbortController()
    const complete = jest.fn()
    view.zoomToFitDrawing(0, undefined, complete, abort.signal)
    abort.abort()
    extents.mockReturnValue(drawing)
    Object.assign(view, { _numOfEntitiesToProcess: 0 })
    jest.advanceTimersByTime(300)
    expect(complete).toHaveBeenCalledTimes(1)
    expect(zoomTo).not.toHaveBeenCalled()
  })
})
