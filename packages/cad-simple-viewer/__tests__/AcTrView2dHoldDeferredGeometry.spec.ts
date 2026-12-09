jest.mock('../src/editor/input/ui/AcEdMTextEditor', () => ({
  AcEdMTextEditor: { getActiveInputBox: jest.fn(() => null) }
}))

jest.mock('three/examples/jsm/libs/stats.module', () => ({
  __esModule: true,
  default: class StatsMock {}
}))

import { AcTrView2d } from '../src/view/AcTrView2d'

/** Private queue entry point, reached for the test only. */
interface DeferredQueueAccess {
  enqueueDeferredGeometry(run: () => Promise<void>, epoch: number): void
}

describe('AcTrView2d.holdDeferredGeometry', () => {
  function makeView() {
    const view = Object.create(AcTrView2d.prototype) as AcTrView2d
    const ensureFonts = jest.fn(() => Promise.resolve())
    Object.assign(view, {
      _convertEpoch: 1,
      _pendingGeometryJobs: 0,
      _deferredGeometryQueue: [],
      _deferredGeometryActive: 0,
      _deferredGroupJobs: 0,
      _deferredGlyphJobs: 0,
      _deferredPumpBudgetStart: 0,
      _deferredPumpTimer: null,
      _holdDeferredGeometry: false,
      _progressiveRendering: false,
      _cooperativeYield: true,
      _isDirty: false,
      _convertPhaseMs: { finishGeometryQueueWait: 0 },
      // Workspace-only busy signals folded into `isProcessingEntities`.
      _loadingLayouts: new Set(),
      _convertingLayers: new Set(),
      _sceneWork: { isBusy: false, reset: jest.fn() },
      _entityUpdateQueue: { isBusy: false, cancel: jest.fn() },
      ensureDeferredFontsReady: ensureFonts,
      stampEntityProcessingIdle: jest.fn()
    })
    return { view, ensureFonts }
  }

  function enqueue(view: AcTrView2d, run: () => Promise<void>) {
    ;(view as unknown as DeferredQueueAccess).enqueueDeferredGeometry(run, 1)
  }

  it('queues jobs without running them while held, but starts font loads', () => {
    const { view, ensureFonts } = makeView()
    view.holdDeferredGeometry = true
    const run = jest.fn(() => Promise.resolve())

    enqueue(view, run)
    enqueue(view, run)

    expect(run).not.toHaveBeenCalled()
    expect(ensureFonts).toHaveBeenCalled()
    expect(view.isProcessingEntities).toBe(true)
  })

  it('runs queued jobs once released and becomes idle', async () => {
    const { view } = makeView()
    view.holdDeferredGeometry = true
    const run = jest.fn(() => Promise.resolve())
    enqueue(view, run)
    enqueue(view, run)

    view.holdDeferredGeometry = false
    expect(run).toHaveBeenCalledTimes(2)

    await new Promise(resolve => setTimeout(resolve, 0))
    expect(view.isProcessingEntities).toBe(false)
  })

  it('runs jobs immediately when not held', () => {
    const { view, ensureFonts } = makeView()
    const run = jest.fn(() => Promise.resolve())

    enqueue(view, run)

    expect(run).toHaveBeenCalledTimes(1)
    expect(ensureFonts).not.toHaveBeenCalled()
  })

  it('abortConversion clears hold so later jobs are not stuck', () => {
    const { view, ensureFonts } = makeView()
    Object.assign(view, {
      _convertQueue: [],
      _viewportRepairOwnerIds: new Set(),
      _claimedConvertObjectIds: new Set(),
      _entityConvertGeneration: new Map(),
      _entityProcessingIdleAt: 0,
      // Workspace-only abort paths (render-update queue, tombstone registry,
      // scene-work tokens) that upstream's partial mock does not stub.
      _entityUpdateQueue: { cancel: jest.fn() },
      _erasedConvertObjectIds: new Set(),
      _sceneWork: { isBusy: false, reset: jest.fn() },
      clearFontLoadedRedrawTimer: jest.fn(),
      clearMeshGlyphFlushTimer: jest.fn(),
      cancelOpenLineworkFrame: jest.fn()
    })
    view.holdDeferredGeometry = true
    enqueue(
      view,
      jest.fn(() => Promise.resolve())
    )
    expect(ensureFonts).toHaveBeenCalledTimes(1)

    view.abortConversion()

    expect(view.holdDeferredGeometry).toBe(false)
    expect(view.isProcessingEntities).toBe(false)

    const run = jest.fn(() => Promise.resolve())
    const access = view as unknown as DeferredQueueAccess
    access.enqueueDeferredGeometry(
      run,
      (view as unknown as { _convertEpoch: number })._convertEpoch
    )
    expect(run).toHaveBeenCalledTimes(1)
    // Not held anymore — pump runs the job without a font-preload side path.
    expect(ensureFonts).toHaveBeenCalledTimes(1)
  })
})
