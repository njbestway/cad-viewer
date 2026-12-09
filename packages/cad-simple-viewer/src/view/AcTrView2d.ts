import {
  AcCmUiYieldGate,
  AcDbAttribute,
  AcDbBlockReference,
  AcDbBlockTableRecord,
  AcDbDatabase,
  AcDbEntity,
  acdbHostApplicationServices,
  AcDbLayerTableRecord,
  AcDbLayerTableRecordAttrs,
  AcDbLayout,
  AcDbMText,
  AcDbObjectId,
  AcDbRasterImage,
  AcDbRay,
  AcDbRenderingCache,
  AcDbSysVarManager,
  AcDbText,
  AcDbViewport,
  AcDbViewportTableRecord,
  AcDbXline,
  AcGeBox2d,
  AcGeBox3d,
  AcGeMatrix3d,
  AcGePoint2d,
  AcGePoint2dLike,
  AcGePoint3d,
  AcGePoint3dLike,
  acgiForegroundColorForBackground,
  AcGiMTextAttachmentPoint,
  AcGiViewport,
  log,
  TEMP_OBJECT_ID_PREFIX
} from '@mlightcad/data-model'
import { AcDbSystemVariables } from '@mlightcad/data-model'
import { FontManager } from '@mlightcad/mtext-renderer'
import {
  type AcTrBatchSlotLifecycleTotals,
  AcTrEntity,
  AcTrGlyphEntity,
  AcTrGroup,
  AcTrHtmlTransientManager,
  AcTrMText,
  AcTrMTextRenderer,
  AcTrRenderer,
  AcTrShape,
  type AcTrSharedBatchEntry,
  type AcTrSharedBatchLifecycleMetrics,
  type AcTrSharedBatchSweepResult,
  AcTrViewportView,
  hasPendingComplexLineTypeGlyphs,
  setAcTrDrawOrderZAllocator
} from '@mlightcad/three-renderer'
import { AcTrMatrixUtil } from '@mlightcad/three-renderer'
import * as THREE from 'three'
import Stats from 'three/examples/jsm/libs/stats.module'
import { CSS2DRenderer } from 'three/examples/jsm/renderers/CSS2DRenderer.js'

import { AcApOpenViewMode } from '../app/AcApOpenDatabaseOptions.js'
import { AcApDocManager, AcApSettingManager } from '../app/index.js'
import { AcApZoomCmd } from '../command/AcApZoomCmd.js'
import { isMarkupHtmlTextEditing } from '../command/markup/AcApMarkupTextEdit.js'
import { notifyMeasurementLayoutChanged } from '../command/measure/AcApMeasurementStore.js'
import { applySelectionEffectColor } from '../editor/global/AcEdSelectionEffectColor.js'
import {
  ACGI_MODEL_SPACE_BACKGROUND,
  isModelSpaceDatabase,
  readLayoutBackgroundColor
} from '../editor/global/AcEdUiColor.js'
import {
  acedIsHandheldDevice,
  ML_UI_Z_CANVAS_HTML_OVERLAY
} from '../editor/global/AcEdUiLayout.js'
import {
  type AcEdGripViewportCandidate,
  acedPickViewportForModelExtents
} from '../editor/grip/AcEdGripViewport.js'
import {
  acedAttachMobileBoxGesture,
  AcEdBaseView,
  AcEdCalculateSizeCallback,
  acedCollectViewportBoxSelectionIds,
  AcEdCommandEventArgs,
  AcEdConditionWaiter,
  AcEdCorsorType,
  AcEdGripManager,
  acedGuardCanvasTouchCallout,
  acedInteractionStrategy,
  acedIsTouchDerivedMouseEvent,
  AcEdMTextEditor,
  AcEdOpenMode,
  AcEdSelectionAction,
  AcEdSelectionMode,
  acedShouldIgnoreCompatMouse,
  AcEdSnapLoupeViewState,
  AcEdSpatialQueryResultItem,
  AcEdSpatialQueryResultItemEx,
  AcEdViewMode,
  AcEdViewportBoxProjection,
  AcEdViewportCoordinateMapper,
  eventBus
} from '../editor/index.js'
import {
  acedBlockReferenceIntersectsSelectionBox,
  acedEntityIntersectsSelectionBox,
  acedNeedsCrossingGeometryRefine
} from '../editor/view/AcEdSelectionBoxIntersect.js'
import { isEffectiveSpatialQueryHit } from '../editor/view/AcEdSpatialQueryResult.js'
import { AcApI18n } from '../i18n/AcApI18n.js'
import {
  type AcApUcsChangedEventArgs,
  AcApUcsService
} from '../service/AcApUcsService.js'
import type { AcTrSpatialSearchOptions } from '../spatialIndex/AcTrSpatialIndex.js'
import type { AcTrLazySpatialChildren } from '../spatialIndex/index.js'
import { acapRunDatabaseEdit } from '../util/AcApDatabaseEdit.js'
import {
  acapResolveContentFrameBox,
  acapResolveLayoutFrameBox,
  acapResolveSavedModelViewFallback
} from '../util/AcApLayoutViewFraming.js'
import {
  collectTextStyleFontNames,
  planTextStyleFontPreload
} from '../util/AcApTextStyleFontPreload.js'
import { AcTrGeometryUtil } from '../util/index.js'
import type { AcApCompareDisplayOptions } from './AcApCompareDisplay.js'
import {
  ACAP_READING_MODE_BACKGROUND,
  AcApReadingModeState
} from './AcApReadingMode.js'
import { AcApUcsIconController } from './AcApUcsIconController.js'
import { AcApUcsIconOverlay } from './AcApUcsIconOverlay.js'
import {
  AcApViewCubeCompassController,
  type AcApViewCubeSetOrientationOptions
} from './AcApViewCubeCompassController.js'
import { AcApViewCubeCompassOverlay } from './AcApViewCubeCompassOverlay.js'
import {
  trySelectReviewOverlay,
  trySelectReviewOverlaysByBox
} from './AcEdReviewOverlayPick.js'
import { AcEdViewKeyHandler } from './AcEdViewKeyHandler.js'
import {
  absorbConvertQueue,
  adaptConvertSliceSize,
  createConvertPending,
  hasPendingActiveOwner
} from './AcTrConvertQueue.js'
import type {
  AcTrConvertSchedulerOptions,
  AcTrConvertSchedulerStats
} from './AcTrConvertScheduler.js'
import {
  ACTR_CONVERT_SCHEDULER_DEFAULT,
  AcTrConvertScheduler
} from './AcTrConvertScheduler.js'
import {
  shouldExtendBboxForDirectEntity,
  tryBuildDirectEntityMeta
} from './AcTrDirectBatch.js'
import { AcTrEntityDisplayController } from './AcTrEntityDisplayController.js'
import {
  AC_TR_ENTITY_UPDATE_SLICE_MAX,
  AcTrEntityUpdateQueue
} from './AcTrEntityUpdateQueue.js'
import {
  assertAcTrGroupWcsBboxesConsistent,
  unionGroupWcsChildBoxes
} from './AcTrGroupWcsBboxAssert.js'
import { AcTrInheritedLayerMaterialMapper } from './AcTrInheritedLayerMaterialMapper.js'
import { computeIntelligentExtentsAsync } from './AcTrIntelligentExtents.js'
import { AcTrLayer } from './AcTrLayer.js'
import { AcTrLayerAppearanceController } from './AcTrLayerAppearanceController.js'
import { AcTrLayout } from './AcTrLayout.js'
import { AcTrLayoutView } from './AcTrLayoutView.js'
import { AcTrLayoutViewManager } from './AcTrLayoutViewManager.js'
import { sortPickResults } from './AcTrPickResultUtil.js'
import { AcTrProgressiveOpenFitController } from './AcTrProgressiveOpenFitController.js'
import { AcTrScene } from './AcTrScene.js'
import type { AcTrSceneReadiness } from './AcTrSceneWorkTracker.js'
import { AcTrSceneWorkTracker } from './AcTrSceneWorkTracker.js'
import type { AcTrViewSessionState } from './AcTrViewSessionState.js'
import { AcTrWorkSlice } from './AcTrWorkSlice.js'
import { shouldRegenDatabaseAfterFontLoad } from './fontLoadRegen.js'

/**
 * Scheduling knobs a phase 2.9 A/B run may toggle per session.
 *
 * The defaults below are the production values; nothing here is applied unless
 * a caller changes it. The two booleans name the phase 2.8 scheduling changes
 * (the redundant `entityModified` wave discard and the cooperative yield
 * between deferred glyph/INSERT jobs) so a regression can be attributed to one
 * of them instead of to "phase 2.8" as a whole.
 */
export interface AcTrLatencyExperimentOptions {
  /**
   * Drop the coalesced `entityModified` wave when `addEntity` re-appends the
   * same ids (phase 2.8). Off = the wave runs and converts the same entities
   * twice, which is the pre-phase-2.8 cost.
   */
  discardRedundantModifyWave: boolean
  /**
   * Move the rest of a deferred glyph/INSERT burst to a fresh macrotask once
   * its budget is spent (phase 2.8). Off = one job restarts the next from its
   * own `finally` (microtask), so a long burst runs in a single task.
   */
  deferGeometryCooperativeYield: boolean
  /** Yield cadence during a non-progressive open (ms). */
  openConvertYieldBudgetMs: number
  /** Yield cadence during a progressive open (ms). */
  progressiveOpenYieldBudgetMs: number
  /** Target wall time of one convert slice while a paper layout is active. */
  convertSliceBudgetMs: number
  /** Upper bound on entities per convert slice. */
  convertSliceMax: number
  /**
   * Entities per *preparation* chunk inside a wave prefix. `0` (the production
   * default) keeps classify/bump synchronous in one task.
   *
   * Only the two loops that touch local arrays and revision counters are
   * chunked. `removeEntities` stays atomic: splitting it would expose a scene
   * whose drawables and spatial index disagree, which is not observable state
   * this build is allowed to hand out.
   */
  wavePrefixChunkMax: number
  /** Deferred glyph/INSERT jobs allowed to run in parallel. */
  deferredGeometryConcurrency: number
  /** Wall time a deferred burst may run before it yields (ms). */
  deferredGeometryYieldBudgetMs: number
}

/** Production scheduling values; see {@link AcTrLatencyExperimentOptions}. */
const DEFAULT_LATENCY_EXPERIMENT: AcTrLatencyExperimentOptions = {
  discardRedundantModifyWave: true,
  deferGeometryCooperativeYield: true,
  openConvertYieldBudgetMs: 300,
  progressiveOpenYieldBudgetMs: 32,
  convertSliceBudgetMs: 64,
  convertSliceMax: AC_TR_ENTITY_UPDATE_SLICE_MAX,
  wavePrefixChunkMax: 0,
  deferredGeometryConcurrency: 8,
  deferredGeometryYieldBudgetMs: 50
}

/**
 * The stages of one entity conversion that a test may observe.
 *
 * The pipeline is `Queued → Claimed → Converting → ReadyToCommit → Rendered`;
 * these hook stages mark the edges a regression can hide in:
 *
 * - `queued` — the drain is about to take work out of `_convertQueue`; the ids
 *   are neither claimed nor in the scene. This is the state an ERASE used to
 *   miss (see `AcApContext`), so it needs its own pause point.
 * - `claimed` — the id holds a claim and a captured revision, no geometry yet.
 *   An ERASE landing here must make the later commit a no-op.
 * - `beforeCommit` — geometry exists but the scene has not been touched yet.
 *   An ERASE landing here must dispose the geometry instead of adding it.
 * - `groupLayer` — one INSERT fragment is about to be committed; a multi-layer
 *   block reference commits one fragment per layer, so an ERASE has to be
 *   re-checked between fragments and not only once before the first one.
 * - `committed` — the drawable is in the scene, so only a removal can undo it.
 *
 * Phase 2.13 adds the wave-level stages below. They fire from
 * {@link AcTrView2d.applyEntityUpdates}, pass an empty object id, and exist so a
 * test can pause *between* the prefix and a slice, or between a resumed yield
 * and the epoch re-validation that follows it.
 *
 * - `wavePrefix` — a coalesced wave was taken, nothing has been removed or
 *   invalidated yet.
 * - `waveFirstSlice` — the first `batchConvert` slice resolved.
 * - `waveYieldPending` — about to ask the scheduler whether to leave the task.
 * - `waveYieldResumed` — the macrotask boundary resolved, the epoch has *not*
 *   been re-checked yet.
 * - `waveLastSlice` — the final slice is about to convert.
 * - `waveEnd` — every slice is converted and the wave is closing.
 *
 * Used by {@link AcTrView2d.setConvertDebugHook}; production never installs a
 * hook, so every stage costs one falsy field check.
 */
export type AcTrConvertDebugStage =
  | 'queued'
  | 'claimed'
  | 'beforeCommit'
  | 'groupLayer'
  | 'committed'
  | 'wavePrefix'
  | 'waveFirstSlice'
  | 'waveYieldPending'
  | 'waveYieldResumed'
  | 'waveLastSlice'
  | 'waveEnd'

/**
 * Options to customize view
 */
export interface AcTrView2dOptions {
  /**
   * Container HTML element used by renderer
   */
  container?: HTMLElement
  /**
   * Callback function used to calculate size of canvas when window resized
   */
  calculateSizeCallback?: AcEdCalculateSizeCallback
  /**
   * Background color
   */
  background?: number
}

/**
 * Default view option values
 */
export const DEFAULT_VIEW_2D_OPTIONS: AcTrView2dOptions = {
  background: ACGI_MODEL_SPACE_BACKGROUND
}

/**
 * Spatial data shared by the layer fragments of one INSERT
 * (see `AcTrView2d.prepareGroupSpatial`).
 */
interface AcTrGroupSpatial {
  lazyChildren?: AcTrLazySpatialChildren
  /** Child boxes to register once, on the first fragment. */
  groupChildBoxes?: AcEdSpatialQueryResultItem[]
  aggregateSpatialBbox: THREE.Box3
  /**
   * XCLIP payload from the INSERT group root. Layer fragments replace that
   * root, so each fragment must carry the same clip for addEntity to apply it.
   */
  spatialClip?: {
    points: Array<{ x: number; y: number; z?: number }>
    displayBoundary?: boolean
    inverted?: boolean
  }
}

/**
 * A 2D CAD viewer component that renders CAD drawings using Three.js.
 *
 * This class extends {@link AcEdBaseView} and provides functionality for:
 * - Rendering 2D CAD drawings with Three.js WebGL renderer
 * - Handling user interactions (pan, zoom, select)
 * - Managing layouts, layers, and entities
 * - Supporting various CAD file formats (DWG, DXF)
 *
 * @example
 * ```typescript
 * const viewer = new AcTrView2d({
 *   canvas: document.getElementById('canvas') as HTMLCanvasElement,
 *   background: 0x000000,
 *   calculateSizeCallback: () => ({
 *     width: window.innerWidth,
 *     height: window.innerHeight
 *   })
 * });
 * ```
 */
export class AcTrView2d extends AcEdBaseView {
  /** The Three.js renderer wrapper for CAD rendering */
  private _renderer: AcTrRenderer
  /**
   * ID of the currently scheduled requestAnimationFrame callback.
   *
   * This value is used to:
   * - Track whether the animation loop is currently running
   * - Prevent scheduling multiple animation loops
   * - Cancel the animation loop when the view is paused, hidden, or disposed
   *
   * A value of `null` indicates that no animation frame is currently scheduled.
   */
  private _rafId: number | null = null
  /** Manager for layout views and viewport handling */
  private _layoutViewManager: AcTrLayoutViewManager
  /** The 3D scene containing all CAD entities organized by layouts and layers */
  private _scene: AcTrScene
  /** Flag indicating if the WebGL scene needs to be re-rendered */
  private _isDirty: boolean
  private _sceneRenderCount = 0
  private _sceneRenderFailureCount = 0
  private _entityGeometryFailureCount = 0
  /** Flag indicating if CSS2D / HTML overlays need a CSS2DRenderer pass */
  private _htmlDirty: boolean
  /** Performance monitoring statistics display */
  private _stats: Stats
  /** Map of missing raster images during rendering */
  private _missedImages: Map<AcDbObjectId, string>
  /** The number of entities waiting for processing */
  private _numOfEntitiesToProcess: number
  /** CSS2D renderer for HTML transient overlays */
  private _css2dRenderer: CSS2DRenderer
  /** Drawing UCS triad overlay (On / at origin). */
  private _ucsIconOverlay: AcApUcsIconOverlay | null = null
  /** Hover / select / grip-edit for a selectable UCS icon. */
  private _ucsIconController: AcApUcsIconController | null = null
  /** AutoCAD-style ViewCube compass (TOP stub + N/E/S/W ring). */
  private _viewCubeCompassOverlay: AcApViewCubeCompassOverlay | null = null
  /** Pointer / twist interaction for the ViewCube compass. */
  private _viewCubeCompassController: AcApViewCubeCompassController | null =
    null
  /**
   * Orbit pivot locked for the duration of a ViewCube drag / animation so
   * selection-center does not jump mid-gesture.
   */
  private _viewCubeGesturePivot: { x: number; y: number; z: number } | null =
    null
  private _onViewCubeLocaleChanged?: () => void
  private _onUcsChanged?: (args: AcApUcsChangedEventArgs) => void
  /**
   * Block table record ids of layouts whose entities are currently being
   * batch-converted into the scene. Used by
   * {@link AcTrView2d.loadLayoutEntitiesIfNeeded} to guard against
   * re-entrant calls before the convert drain flips
   * `AcTrLayout.isLoaded` to `true`, which would otherwise duplicate
   * entities when the same layout tab is clicked twice in quick succession.
   */
  private _loadingLayouts: Set<AcDbObjectId> = new Set()
  /**
   * Block table record ids of layouts that have already received an
   * initial zoom-to-fit. Used by the `layoutSwitched` handler to apply
   * the auto-zoom **only on the first user visit** to each layout, and
   * to preserve the camera state on subsequent visits (matches AutoCAD's
   * per-tab view persistence).
   *
   * Cannot be inferred from `_layoutViewManager.has(btrId)` because
   * `addLayout` pre-creates an `AcTrLayoutView` for every layout in the
   * DWG at document load time — by the time the user clicks a layout
   * tab the view already exists, so "first existence of view" is
   * always false. This set tracks the orthogonal question "has the user
   * actually focused on this layout before?".
   *
   * Marked from two entry points:
   *  - `onAfterOpenDocument` (via `markLayoutAsInitialized`): the
   *    document's startup layout is initialized externally, so we don't
   *    auto-zoom again when the user clicks back to it.
   *  - `layoutSwitched` handler: after the first user-driven switch
   *    completes its initial zoom-to-fit.
   */
  private _initializedLayouts: Set<AcDbObjectId> = new Set()
  /**
   * Layouts already framed by `AcApDocManager.onAfterOpenDocument` before a
   * first-visit async zoom runs. Suppresses redundant `applyInitialZoom` /
   * `zoomToFitDrawing(..., layoutBtrId)` callbacks that would override the
   * application layer's initial camera when startup and layout-switch events
   * race during document open.
   */
  private _externallyFramedLayouts: Set<AcDbObjectId> = new Set()
  /**
   * Open options → Initial view (`Extents` / `Saved`) for this document.
   * Applied at document open for the startup layout, and again on the
   * **first visit** to every other layout the user has not framed yet.
   */
  private _openViewMode: AcApOpenViewMode = AcApOpenViewMode.Extents
  private _autoSavedViewFallback = false
  /**
   * Pending Auto saved-view validation (waiter + layout `viewChanged`
   * listener). Cancelled on document/session teardown so a parked layout
   * view is not retained by the interval for up to the 120s timeout.
   */
  private _autoSavedViewValidation: {
    waiter: AcEdConditionWaiter
    dispose: () => void
  } | null = null
  /**
   * Layout cameras captured by {@link clearForRegen}. Each entry is applied
   * (and dropped) when the regen recreates that layout's view.
   */
  private _regenCameras = new Map<
    AcDbObjectId,
    { center: AcGePoint2dLike; zoom: number }
  >()
  /**
   * True once this document's scene has fat-line geometry for LWDISPLAY.
   * Opening with LWDISPLAY off keeps cheap `GL_LINES`; the first enable may
   * need one upgrade regen, after which toggles only flip `linewidth`.
   */
  private _lineWeightGeometryReady = false
  /** Progressive camera framing while entities batch-convert at document open. */
  private readonly _progressiveOpenFit: AcTrProgressiveOpenFitController
  /** Entity display policy for layer-aware conversion skipping. */
  private readonly _entityDisplay: AcTrEntityDisplayController
  /** Layer appearance sync for style-table changes and text refresh. */
  private _layerAppearance: AcTrLayerAppearanceController
  /** INSERT layer-0 inheritance material remapping. */
  private readonly _inheritedLayerMaterialMapper: AcTrInheritedLayerMaterialMapper
  /**
   * Layer names with an in-flight {@link convertMissingEntitiesOnLayer} pass.
   *
   * {@link updateLayer} triggers that conversion fire-and-forget when a layer
   * becomes visible again. Rapid or repeated layer-on events for the same name
   * would otherwise start parallel {@link batchConvert} runs over the same
   * pending entities. `hasEntity` prevents duplicate scene entries, but not the
   * wasted conversion work — this set skips re-entry until the current pass ends.
   */
  private readonly _convertingLayers = new Set<string>()
  /**
   * Object ids claimed by an in-flight interactive {@link batchConvert},
   * including deferred glyph commits that have not yet called
   * {@link AcTrScene.addEntity}. Without this, a second convert pass can
   * append another batched slot for the same id (visible as doubled TEXT
   * linetype labels) because {@link hasEntity} is still false.
   */
  private readonly _claimedConvertObjectIds = new Set<string>()
  /**
   * Per-objectId convert generation. Bumped by {@link updateEntity} so an
   * in-flight progressive {@link batchConvert} / deferred commit for the same
   * id cannot `addEntity` after the scene was cleared for reconversion
   * (ghost RasterImage / pre-replacement pixels).
   */
  private readonly _entityConvertGeneration = new Map<string, number>()
  /**
   * Object ids erased from the database while a convert for them was still
   * queued or in flight. A later {@link batchConvert} pass must not append them
   * again (bulk ERASE of a large selection finishes long after the ids were
   * dropped from the queue), so the id is sticky until it is re-appended by
   * Undo/Redo through {@link addEntity}.
   */
  private readonly _erasedConvertObjectIds = new Set<string>()
  /**
   * Stale conversions dropped by the commit gate, counted by reason.
   *
   * Diagnostics only. A bulk ERASE legitimately produces `erased`
   * rejections (one per id that was queued or in flight); `notInDatabase`
   * must stay 0 for a healthy open because it means an entity was converted
   * without ever being registered in its database, or was dropped there
   * without a notification reaching the view.
   */
  private readonly _staleConvertRejections = {
    session: 0,
    revision: 0,
    erased: 0,
    notInDatabase: 0
  }
  /**
   * Test-only pause point inside the convert pipeline. Never assigned in
   * production; see {@link setConvertDebugHook}.
   */
  private _convertDebugHook?: (
    stage: AcTrConvertDebugStage,
    objectId: string
  ) => void | Promise<void>
  /**
   * Coalesces the `entityModified` fan-out into bounded render-update waves.
   *
   * A transaction commit delivers its `entityModified` notifications one
   * entity at a time, so a bulk MOVE used to start one independent
   * remove → convert → commit pipeline per entity. This queue deduplicates by
   * object id, merges everything a single synchronous commit enqueues into one
   * wave, drops old geometry in one {@link AcTrScene.removeEntities} call, and
   * re-converts through a single controlled chain. Geometry is still rebuilt
   * per entity; only the scheduling is batched.
   */
  private readonly _entityUpdateQueue = new AcTrEntityUpdateQueue({
    apply: entities => this.applyEntityUpdates(entities),
    onEnqueue: (_entity, objectId) => this.invalidateEntityConversion(objectId)
  })
  /**
   * When true, entity conversion during document open yields cooperatively so
   * geometry paints incrementally while the open overlay is still visible.
   */
  private _progressiveRendering = false
  private _backgroundTextLoading = false
  /**
   * When true, open-time convert includes off/frozen-layer entities so HTML
   * export does not need a second convert pass for those entities.
   */
  private _convertInvisibleLayers = false
  /**
   * When false, {@link batchConvert} skips cooperative setTimeout yields.
   * Headless CLI sets this false; interactive viewers leave it true.
   */
  private _cooperativeYield = true
  /**
   * Serial convert queue for progressive opens. Chunks from `entityAppended`
   * enqueue here and a single drain loop runs {@link batchConvert}, so scene
   * convert overlaps ENTITY flush instead of waiting for a post-open
   * `setTimeout` storm after the loading overlay hides.
   */
  private _convertQueue: AcDbEntity[] = []
  /**
   * Paper-space block table record ids whose viewport entities were converted
   * before an {@link AcTrLayoutView} existed, so {@link batchConvert} could
   * not create the {@link AcTrViewportView}. Repaired when that layout view
   * is created.
   */
  private readonly _viewportRepairOwnerIds = new Set<string>()
  /** In-flight progressive convert drain; shared so awaiters wait for the queue. */
  private _convertDrainPromise: Promise<void> | null = null
  /**
   * Pending-work tokens for scene-changing work that is *registered* before it
   * reaches a queue the counters can see.
   *
   * `isProcessingEntities` is built from queue depths, so it reads idle in the
   * windows where work exists but has not been enqueued yet: a layout load that
   * started with `void convert()`, an export pass assembling its list, a drain
   * that already decremented `_numOfEntitiesToProcess` but has not finished
   * repairing viewports. {@link AcTrSceneWorkTracker} closes those windows with
   * a counter and an epoch instead of a fixed delay, and its epoch is what lets
   * a `waitUntilSceneReady` in flight restart when the document is replaced.
   */
  private readonly _sceneWork = new AcTrSceneWorkTracker()
  /**
   * Single pending empty-shared-batch sweep, or `null`.
   *
   * A batch that went empty must survive one sweep without being refilled
   * before it is released (an `ERASE` is followed by an `Undo` one wave later).
   * The second sweep is what brings a settled scene's empty count to zero, and
   * it is a single macrotask rather than a repeat timer.
   */
  private _sharedBatchSweepTimer: ReturnType<typeof setTimeout> | null = null
  /**
   * Scheduling knobs for an A/B run; production values unless changed.
   *
   * Kept on the instance (not only as static constants) so one browser session
   * can measure a configuration without rebuilding: the phase 2.9 latency A/B
   * compares the phase 2.8 scheduling changes and the 300/64/32 ms slice
   * budgets against each other in the same build.
   */
  private _latencyExperiment: AcTrLatencyExperimentOptions = {
    ...DEFAULT_LATENCY_EXPERIMENT
  }
  /**
   * Phase 2.12 convert-wave pacer. Disabled by default: with
   * {@link AcTrConvertSchedulerOptions.enabled} false the update path takes
   * exactly the pre-2.12 shape, which is what lets one build serve both arms of
   * the A/B.
   *
   * The budget belongs here, on the loop that iterates slices, and not on the
   * per-call `AcCmUiYieldGate` inside {@link batchConvert}: that gate is rebuilt
   * for every call, so a 300 ms budget was compared against one ~26 ms slice 98
   * times in a row and never fired (PHASE212_MOVE_CONVERSION_AUDIT.md §7).
   */
  private _convertScheduler = new AcTrConvertScheduler(
    ACTR_CONVERT_SCHEDULER_DEFAULT
  )
  /**
   * Bumped by {@link clear} so an in-flight {@link batchConvert} abandons
   * scene writes and counter updates after the view has been reset for a new
   * document open.
   */
  private _convertEpoch = 0
  /**
   * Per-objectId generation for transient overlay draws. Each
   * {@link addTransientEntity} / {@link removeTransientEntity} bumps the
   * counter so a stale `asyncDraw` cannot publish an older jig frame after a
   * newer cursor update already started.
   */
  private _transientDrawGeneration = new Map<string, number>()
  /**
   * Nested count of in-flight transient convert/asyncDraw passes that need
   * {@link AcTrRenderContext.skipMeshGlyphInstancing}. Kept elevated until
   * every jig `asyncDraw` finishes so nested MTEXT cannot enqueue world
   * InstancedMesh slots mid-preview.
   */
  private _transientSkipMeshGlyphDepth = 0
  /** Last time progressive open actually painted mid-convert. */
  private _lastProgressivePaintAt = 0
  /**
   * When true, the next progressive mid-open paint must not be throttled
   * (camera moved — user pan/zoom or incremental auto-fit).
   */
  private _progressivePaintUrgent = false
  /** Pause convert until this `performance.now()` after user input. */
  private _progressiveInputPauseUntil = 0
  /** Mid-open WebGL paints while progressive convert was still running. */
  private _progressivePaintCount = 0
  /** Cooperative yields taken inside progressive {@link batchConvert}. */
  private _progressiveYieldCount = 0
  /** Removes progressive open input listeners registered in the constructor. */
  private _disposeProgressiveInputWatch?: () => void
  /**
   * Saved view was not applied at open. Frame batch bounds once linework
   * convert drains, so the canvas is not blank until deferred glyphs finish.
   * Applied on a timer so it does not run on the entity-parse stack.
   */
  private _openLineworkFramePending = false
  private _openLineworkFrameTimer: ReturnType<typeof setTimeout> | null = null
  /**
   * In-flight + queued glyph/group geometry jobs that await fonts via asyncDraw.
   * Counted separately so linework convert can continue while text waits.
   */
  private _pendingGeometryJobs = 0
  /**
   * Waiting deferred geometry runners. Capped concurrency avoids scheduling
   * thousands of INSERT/text `asyncDraw` jobs at once (large multi-sheet DWGs
   * otherwise flood the main thread and freeze on "Rendering drawing ...").
   */
  private _deferredGeometryQueue: Array<{
    run: () => Promise<void>
    epoch: number
    /**
     * `group` for INSERTs that still host empty glyph shells, `glyph` for
     * TEXT/MTEXT/complex-linetype jobs. Reported separately by OPENPROF so a
     * text-heavy drawing can be told apart from a huge-block drawing.
     */
    kind: 'group' | 'glyph'
    /** Enqueue time, used to report deferred-queue wait per job. */
    enqueuedAt: number
  }> = []
  /** Currently executing deferred geometry runners. */
  private _deferredGeometryActive = 0
  /** See {@link holdDeferredGeometry}. */
  private _holdDeferredGeometry = false
  /**
   * Start of the current deferred-geometry burst, used to decide when the rest
   * of the queue has to move to a new macrotask. Zero means "no burst".
   */
  private _deferredPumpBudgetStart = 0
  /** Pending timer that resumes a deferred burst after a yield. */
  private _deferredPumpTimer: ReturnType<typeof setTimeout> | null = null
  /** Queued + running deferred jobs split by kind (OPENPROF diagnostics). */
  private _deferredGroupJobs = 0
  private _deferredGlyphJobs = 0
  /**
   * Debounced glyph rebuild after {@link FontManager.events.fontLoaded} so a
   * burst of lazy face loads (simsun + malgun, etc.) triggers one redraw pass.
   */
  private _fontLoadedRedrawTimer: ReturnType<typeof setTimeout> | null = null
  private _fontLoadedRedrawEpoch = 0
  /**
   * Debounce for the full regen triggered by a live `LTSCALE`/`CELTSCALE`
   * change. A single command commit dispatches one `sysVarChanged`, but a
   * non-transactional write (property panel, programmatic `db.ltscale =`) can
   * dispatch twice (manager + db setter), so coalesce bursts into one regen.
   */
  private _linetypeScaleRegenTimer: ReturnType<typeof setTimeout> | null = null
  /**
   * `performance.now()` when convert and deferred glyph jobs last reached
   * idle together. Zero until that first transition. Used to ignore the
   * open-time `fontLoaded` regen that replays the loading spinner.
   */
  private _entityProcessingIdleAt = 0
  /**
   * Convert epoch for which text-style font preload was started.
   */
  private _textStyleFontPreloadEpoch = -1
  /**
   * In-flight (or resolved) preload of {@link AcDbTextStyleTable.fonts}.
   * Started at conversion stage `STYLE` END so download overlaps LAYER/BLOCK/
   * ENTITY parse and linework convert; glyph jobs await this before draw.
   */
  private _textStyleFontPreloadPromise: Promise<void> | null = null
  /** Grip point display and drag editing (Write mode only). */
  private _gripManager: AcEdGripManager
  /** Global keyboard shortcuts for the view (undo/redo, erase, etc.). */
  private _keyHandler: AcEdViewKeyHandler
  /** Removes iOS canvas long-press callout listeners registered in the constructor. */
  private _disposeCanvasTouchCallout: (() => void) | undefined
  /** Removes mobile long-press box-selection gesture listeners. */
  private _disposeMobileBoxGesture: (() => void) | undefined
  /**
   * Aborts canvas / document DOM listeners registered on this view.
   * Custom singleton listeners are removed explicitly in {@link dispose}.
   */
  private readonly _viewDomAbort = new AbortController()
  private _viewDisposed = false
  /** Named listeners so dispose can detach from shared singletons. */
  private _onFontNotFound?: (args: { fontName: string; count?: number }) => void
  private _onFontLoaded?: (args?: { fontName?: string }) => void
  private _onSysVarChanged?: (args: {
    name: string
    database?: AcDbDatabase
  }) => void
  private _onSettingsModified?: (args: { key: string; value: unknown }) => void
  private _onLayoutSwitched?: (args: {
    layout: AcDbLayout & { database?: object }
  }) => void
  private _onCommandWillStartHitTest?: (args: AcEdCommandEventArgs) => void
  private _onCommandEndedHitTest?: () => void
  /** Transient reading mode forces black linework on a white canvas. */
  private readonly _readingMode = new AcApReadingModeState({
    getCurrentBackgroundColor: () => this._renderer.currentBackgroundColor,
    applyViewClearColor: value => this.applyViewClearColor(value),
    setCompareDisplay: options => this.setCompareDisplay(options),
    markDirty: () => {
      this._isDirty = true
    }
  })

  /**
   * Promise that resolves when text-style fonts needed by deferred glyph jobs
   * are ready. Shared so concurrent deferred jobs do not each await a long
   * font preload.
   */
  private _deferredFontsReady: Promise<void> | null = null

  /** Convert-phase wall timers (ms) for OPENPERF diagnostics. */
  private _convertPhaseMs = {
    finishGeometry: 0,
    groupGlyph: 0,
    /** Cumulative `asyncDraw` work inside finishEntityGeometry (excludes awaitFonts). */
    finishGeometryAsyncDraw: 0,
    /** Cumulative deferred-queue wait (enqueue → job start). */
    finishGeometryQueueWait: 0,
    handleGroup: 0,
    insertsSplit: 0,
    insertsDeferredWhole: 0,
    addEntity: 0,
    awaitFonts: 0,
    /**
     * Wall time spent inside {@link batchConvert} slices of the convert drain.
     * Serial, so it is real wall time (unlike the cumulative glyph timers).
     */
    convertDrain: 0,
    glyphEntityCount: 0,
    mtextCount: 0,
    shapeCount: 0,
    sharedGlyphDrawCount: 0
  }

  /** Last text-style font preload plan (for OPENPERF). */
  private _fontPreloadDiag: {
    critical: string[]
    /** @deprecated Prefer {@link preset}; kept for OPENPROF compatibility. */
    workerWarm: string[]
    background: string[]
    /** Full default/symbol preset loaded at open start (drawing-independent). */
    preset: string[]
    workerSkipped: number
    /** Where mesh/style faces are parsed for this open. */
    parseSite?: 'main' | 'worker'
  } | null = null

  private ensureDeferredFontsReady(): Promise<void> {
    if (!this._deferredFontsReady) {
      const t0 = performance.now()
      // Only STYLE-table faces gate glyph bake. The default/symbol preset is
      // started at open but never awaited here: mtext-renderer awaits the
      // fallback chain per draw when the text actually needs it (CJK on a
      // style without a CJK face), so a drawing whose text styles cover their
      // own characters no longer waits for simsun/hztxt.
      const ready = this.awaitTextStyleFontsReady().then(
        () => undefined,
        () => undefined
      )
      this._deferredFontsReady = ready.then(() => {
        this._convertPhaseMs.awaitFonts += performance.now() - t0
      })
    }
    return this._deferredFontsReady
  }

  /**
   * Convert-drain wall time (ms) accumulated so far in this open, without
   * resetting it. OPENPROF reads it when `db.read` resolves to tell how much
   * scene conversion ran inside the read.
   */
  peekConvertDrainMs(): number {
    return this._convertPhaseMs.convertDrain
  }

  /**
   * Returns and resets convert-phase wall timers collected during the last open.
   */
  takeConvertPhaseTimings() {
    const snapshot = {
      ...this._convertPhaseMs,
      fontPreload: this._fontPreloadDiag
        ? { ...this._fontPreloadDiag }
        : undefined
    }
    this._convertPhaseMs = {
      finishGeometry: 0,
      groupGlyph: 0,
      finishGeometryAsyncDraw: 0,
      finishGeometryQueueWait: 0,
      handleGroup: 0,
      insertsSplit: 0,
      insertsDeferredWhole: 0,
      addEntity: 0,
      awaitFonts: 0,
      convertDrain: 0,
      glyphEntityCount: 0,
      mtextCount: 0,
      shapeCount: 0,
      sharedGlyphDrawCount: 0
    }
    this._fontPreloadDiag = null
    return snapshot
  }

  /** Extra idle window after canvas pointerdown/wheel so gestures stay fluid. */
  private static readonly PROGRESSIVE_INPUT_PAUSE_MS = 120
  /**
   * Minimum interval between progressive mid-open paints driven by convert
   * (ms). Full-scene WebGL paints dominate open wall time; user camera
   * changes bypass this throttle via {@link _progressivePaintUrgent}.
   */
  private static readonly PROGRESSIVE_OPEN_PAINT_INTERVAL_MS = 2500
  /**
   * Minimum interval between interactive non-progressive mid-open paints (ms)
   * while convert / deferred glyphs run under "Rendering drawing ...".
   * Longer than {@link PROGRESSIVE_OPEN_PAINT_INTERVAL_MS}: the overlay is
   * semi-transparent (`rgba(0,0,0,0.45)`), but each paint still redraws the
   * full scene and used to fire on every glyph completion. Headless
   * (`cooperativeYield` false) skips these paints entirely.
   */
  private static readonly NON_PROGRESSIVE_OPEN_PAINT_INTERVAL_MS = 4000
  /**
   * Paint cadence (ms) while text streams in after linework is done and the
   * overlay has hidden ({@link backgroundTextLoading}). The user is looking
   * at the drawing, so text should appear promptly, but each paint redraws
   * the whole scene, so not on every glyph job.
   */
  private static readonly TEXT_STREAM_PAINT_INTERVAL_MS = 500

  /**
   * Creates a new 2D CAD viewer instance.
   *
   * @param options - Configuration options for the viewer
   * @param options.container - Optional HTML container element. If not provided, a new container will be created
   * @param options.calculateSizeCallback - Optional callback function to calculate canvas size on window resize
   * @param options.background - Optional background color as hex number (default: 0x000000)
   */
  constructor(options: AcTrView2dOptions = DEFAULT_VIEW_2D_OPTIONS) {
    const mergedOptions: AcTrView2dOptions = {
      ...DEFAULT_VIEW_2D_OPTIONS,
      ...options
    }

    const container = mergedOptions.container ?? document.createElement('div')
    mergedOptions.container = container
    container.style.overflow = 'hidden'
    // Allow focusing the container after canvas clicks so document-level
    // shortcuts stay scoped to this viewer without stealing host-page focus.
    if (!container.hasAttribute('tabindex')) {
      container.tabIndex = -1
    }

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true
    })
    // Required for INSERT XCLIP (AcDbSpatialFilter) material.clippingPlanes.
    renderer.localClippingEnabled = true
    container.appendChild(renderer.domElement)
    renderer.domElement.style.display = 'block'
    renderer.domElement.style.maxWidth = '100%'
    renderer.domElement.style.maxHeight = '100%'
    // Keep one-finger picks (measure snap loupe) from being stolen by the
    // browser scroll / long-press copy-selection callout (especially iOS).
    const disposeCanvasTouchCallout = acedGuardCanvasTouchCallout(
      renderer.domElement,
      container
    )

    super(renderer.domElement, container)
    this._disposeCanvasTouchCallout = disposeCanvasTouchCallout
    const onProgressiveInput = () => this.noteProgressiveUserInput()
    // Pointer and wheel both claim shortcut focus so undo/erase still work
    // after zooming without a prior click, without stealing focus from host
    // inputs/textareas/contenteditable fields.
    const onCanvasPointerDown = (event: PointerEvent) => {
      onProgressiveInput()
      this.focusViewerForShortcuts()
      if (event.pointerType !== 'touch') {
        this._layoutViewManager?.activeLayoutView?.configureMouseDown(event)
      }
    }
    const onCanvasWheel = () => {
      onProgressiveInput()
      this.focusViewerForShortcuts()
    }
    renderer.domElement.addEventListener('pointerdown', onCanvasPointerDown, {
      capture: true
    })
    renderer.domElement.addEventListener('wheel', onCanvasWheel, {
      capture: true,
      passive: true
    })
    this._disposeProgressiveInputWatch = () => {
      renderer.domElement.removeEventListener(
        'pointerdown',
        onCanvasPointerDown,
        { capture: true }
      )
      renderer.domElement.removeEventListener('wheel', onCanvasWheel, {
        capture: true
      })
    }
    this._gripManager = new AcEdGripManager(this)
    this._keyHandler = new AcEdViewKeyHandler(this)
    if (options.calculateSizeCallback) {
      this.setCalculateSizeCallback(options.calculateSizeCallback)
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    renderer.setSize(this.width, this.height)

    this._renderer = new AcTrRenderer(renderer)
    // Shared across all layer batched groups so later entities (e.g. wipeouts)
    // occlude earlier linework via depth, matching AutoCAD draw order.
    setAcTrDrawOrderZAllocator(() => this._renderer.allocateDrawOrderZ())
    const fontMapping = AcApSettingManager.instance.fontMapping
    this._renderer.setFontMapping(fontMapping)
    this._onFontNotFound = args => {
      eventBus.emit('font-not-found', {
        fontName: args.fontName,
        count: args.count ?? 0
      })
    }
    this._onFontLoaded = args => {
      // Lazy load success clears FontManager.missedFonts; refresh status-bar state.
      eventBus.emit('missed-data-changed', {})
      // On-demand faces (e.g. style `malgun`) may finish after the first glyph
      // bake. Rebuild text so Hangul is not left as permanent '?'.
      this.scheduleGlyphRedrawAfterFontLoad(args?.fontName)
    }
    this._renderer.events.fontNotFound.addEventListener(this._onFontNotFound)
    this._renderer.events.fontLoaded.addEventListener(this._onFontLoaded)

    this._scene = this.createScene()
    this._layerAppearance = new AcTrLayerAppearanceController(
      this._scene,
      this._renderer
    )
    this._inheritedLayerMaterialMapper = new AcTrInheritedLayerMaterialMapper(
      layerName => this._layerAppearance.getEffectiveLayerTraits(layerName),
      this._renderer
    )
    // Initialize background color through setter to keep renderer/cursor in sync.
    this.backgroundColor =
      mergedOptions.background ?? ACGI_MODEL_SPACE_BACKGROUND
    // During main-view construction the manager singleton is not published yet,
    // so treat a missing manager as "this is the primary canvas".
    this._stats = this.createStats(
      AcApSettingManager.instance.isShowStats &&
        (AcApDocManager.tryGetInstance() == null || this.isActiveManagedView())
    )

    // Layout background sysvars drive the canvas clear colour and ACI-7
    // inversion (`MODELBKCOLOR` for model space, `PAPERBKCOLOR` for the
    // active layout). `COLORTHEME` only affects UI chrome — see
    // `useDark` / `AcEdUiTheme`, not the renderer foreground.
    // `SELECTIONEFFECTCOLOR` drives selection highlight paint.
    const sysVarManager = AcDbSysVarManager.instance()
    const modelBkVar = AcDbSystemVariables.MODELBKCOLOR.toLowerCase()
    const paperBkVar = AcDbSystemVariables.PAPERBKCOLOR.toLowerCase()
    const ltscaleVar = AcDbSystemVariables.LTSCALE.toLowerCase()
    const celtscaleVar = AcDbSystemVariables.CELTSCALE.toLowerCase()
    const ucsIconVar = AcDbSystemVariables.UCSICON.toLowerCase()
    const selectionEffectColorVar =
      AcDbSystemVariables.SELECTIONEFFECTCOLOR.toLowerCase()
    this._onSysVarChanged = args => {
      const nameLower = args.name.toLowerCase()
      if (nameLower === ucsIconVar && args.database) {
        AcApUcsService.syncIconSettingsFromSysVar(args.database)
      }
      if (nameLower === selectionEffectColorVar && args.database) {
        this.applySelectionEffectColorFromDatabase(args.database)
      }
      if (nameLower === modelBkVar || nameLower === paperBkVar) {
        const database = args.database
        if (!database) return
        const isModelSpace = this.isModelSpaceLayout(database)
        const applies =
          (nameLower === modelBkVar && isModelSpace) ||
          (nameLower === paperBkVar && !isModelSpace)
        if (!applies) {
          return
        }
        this.applyCanvasBackground(
          readLayoutBackgroundColor(database, isModelSpace)
        )
        return
      }
      // LTSCALE / CELTSCALE are baked into the linetype shader `scale` uniform
      // and complex-line-type geometry at material / geometry build time, and the
      // material cache key omits them — so a live change cannot repaint via a
      // redraw. Push the new values to this view's renderer and force a full
      // regen (clear + reconvert) so cached materials are disposed and rebuilt
      // against the new scale. The value reaches us through `db.ltscale` /
      // `db.celtscale`, whose setters dispatch `sysVarChanged` on commit and on
      // undo/redo, so Ctrl+Z re-triggers this path and reverts the density.
      if (nameLower === ltscaleVar || nameLower === celtscaleVar) {
        const database = args.database
        if (!database) return
        this.ltscale = database.ltscale
        this.celtscale = database.celtscale
        if (this.isActiveManagedView()) {
          this.scheduleLinetypeScaleRegen()
        }
      }
    }
    sysVarManager.events.sysVarChanged.addEventListener(this._onSysVarChanged)

    this._onSettingsModified = args => {
      if (args.key == 'isShowStats') {
        this.toggleStatsVisibility(this._stats, args.value as boolean)
      }
      if (args.key === 'isShowViewCubeCompass') {
        this._viewCubeCompassController?.sync()
      }
    }
    AcApSettingManager.instance.events.modified.addEventListener(
      this._onSettingsModified
    )

    let selectionStartWcs: AcGePoint2dLike | null = null
    let selectionStartCanvas: AcGePoint2dLike | null = null
    let selectionPreviewEl: HTMLDivElement | null = null
    let selectionButton: number | null = null

    const canHandleIdlePointer = () => {
      return (
        !this.editor.isActive &&
        !AcEdMTextEditor.getActiveInputBox() &&
        !isMarkupHtmlTextEditing() &&
        !this._gripManager.isDragging
      )
    }

    const canHandleSelectionGesture = () => {
      return this.mode === AcEdViewMode.SELECTION && canHandleIdlePointer()
    }

    const canHandleMobileBoxGesture = () => {
      return (
        canHandleIdlePointer() &&
        acedInteractionStrategy().canIdleTouchBox(this.mode)
      )
    }

    const clearSelectionPreview = () => {
      selectionPreviewEl?.remove()
      selectionPreviewEl = null
    }

    const resetSelectionDrag = () => {
      selectionStartWcs = null
      selectionStartCanvas = null
      selectionButton = null
      clearSelectionPreview()
    }

    const beginSelectionPreview = (clientX: number, clientY: number) => {
      selectionStartCanvas = this.viewportToCanvas({
        x: clientX,
        y: clientY
      })
      selectionStartWcs = this.screenToWorld(selectionStartCanvas)
      clearSelectionPreview()
      selectionPreviewEl = document.createElement('div')
      selectionPreviewEl.className = 'ml-jig-preview-rect'
      this.container.appendChild(selectionPreviewEl)
    }

    const updateSelectionPreview = (
      clientX: number,
      clientY: number,
      action: AcEdSelectionAction = 'replace'
    ) => {
      if (!selectionStartWcs || !selectionPreviewEl || !selectionStartCanvas) {
        return
      }

      const curCanvas = this.viewportToCanvas({ x: clientX, y: clientY })
      const curWcs = this.screenToWorld(curCanvas)

      const p1 = this.worldToScreen(selectionStartWcs)
      const p2 = this.worldToScreen(curWcs)

      const left = Math.min(p1.x, p2.x)
      const top = Math.min(p1.y, p2.y)
      const width = Math.abs(p1.x - p2.x)
      const height = Math.abs(p1.y - p2.y)

      const mode = this.getSelectionMode(selectionStartCanvas, curCanvas)
      const style = this.getSelectionPreviewStyle(mode, action)

      Object.assign(selectionPreviewEl.style, {
        left: `${left}px`,
        top: `${top}px`,
        width: `${width}px`,
        height: `${height}px`,
        borderStyle: style.borderStyle,
        background: style.background
      })
      selectionPreviewEl.style.setProperty('--line-color', style.lineColor)
    }

    const finishSelection = (
      clientX: number,
      clientY: number,
      action: AcEdSelectionAction,
      isClick: boolean
    ) => {
      if (!selectionStartWcs || !selectionStartCanvas) return

      const endCanvas = this.viewportToCanvas({
        x: clientX,
        y: clientY
      })
      const endWcs = this.screenToWorld(endCanvas)
      clearSelectionPreview()

      if (isClick) {
        if (trySelectReviewOverlay(this, endCanvas.x, endCanvas.y, action)) {
          if (action === 'replace') {
            this.selectionSet.clear()
            this._ucsIconController?.clearSelection()
          }
        } else if (
          action === 'replace' &&
          this._ucsIconController?.trySelect(endCanvas.x, endCanvas.y)
        ) {
          this.selectionSet.clear()
          this.htmlTransientManager.deselectAll()
        } else if (this.entitySelectionEnabled) {
          const picked = this.is3dModelView()
            ? this.pickFromScreen(endCanvas)
            : this.pick(endWcs)
          if (picked.length > 0) {
            if (action === 'replace') {
              this.htmlTransientManager.deselectAll()
              this._ucsIconController?.clearSelection()
            }
            this.applySelection([picked[0].id], action)
          } else if (action === 'replace') {
            this.selectionSet.clear()
            this._ucsIconController?.clearSelection()
          }
        } else if (action === 'replace') {
          this.selectionSet.clear()
          this._ucsIconController?.clearSelection()
        }
      } else {
        const box = new AcGeBox2d()
          .expandByPoint(selectionStartWcs)
          .expandByPoint(endWcs)
        const mode = this.getSelectionMode(selectionStartCanvas, endCanvas)
        if (this.entitySelectionEnabled) {
          if (this.is3dModelView()) {
            this.selectByProjected3dBox(
              selectionStartCanvas,
              endCanvas,
              mode,
              action
            )
          } else {
            this.selectByBoxWithMode(box, mode, action)
          }
        }
        trySelectReviewOverlaysByBox(this, box, mode, action)
      }

      selectionStartWcs = null
      selectionStartCanvas = null
    }

    const viewDomSignal = this._viewDomAbort.signal

    this.canvas.addEventListener(
      'mousedown',
      e => {
        if (!this.isMouseSelectionGesture(e)) return
        if (!canHandleSelectionGesture()) return
        if (acedIsTouchDerivedMouseEvent(e) || acedShouldIgnoreCompatMouse()) {
          return
        }

        selectionButton = e.button
        beginSelectionPreview(e.clientX, e.clientY)
      },
      { signal: viewDomSignal }
    )

    this.canvas.addEventListener(
      'mousemove',
      e => {
        if (
          !selectionStartWcs ||
          !selectionPreviewEl ||
          !selectionStartCanvas
        ) {
          return
        }
        if (acedIsTouchDerivedMouseEvent(e) || acedShouldIgnoreCompatMouse()) {
          return
        }

        updateSelectionPreview(
          e.clientX,
          e.clientY,
          this.getPointerSelectionAction(e)
        )
      },
      { signal: viewDomSignal }
    )

    this.canvas.addEventListener(
      'mouseup',
      e => {
        if (this._gripManager.isDragging) {
          resetSelectionDrag()
          return
        }
        if (e.button !== selectionButton) return
        if (!selectionStartWcs || !selectionStartCanvas) return
        if (acedIsTouchDerivedMouseEvent(e) || acedShouldIgnoreCompatMouse()) {
          return
        }

        const endCanvas = this.viewportToCanvas({
          x: e.clientX,
          y: e.clientY
        })
        const action = this.getPointerSelectionAction(e)
        finishSelection(
          e.clientX,
          e.clientY,
          action,
          this.isSelectionClick(selectionStartCanvas, endCanvas)
        )
        selectionButton = null
      },
      { signal: viewDomSignal }
    )

    this._disposeMobileBoxGesture = acedAttachMobileBoxGesture({
      element: this.canvas,
      shouldStart: () => canHandleMobileBoxGesture(),
      setNavigationEnabled: enabled => {
        this.setNavigationEnabled(enabled)
      },
      onActivate: (clientX, clientY) => {
        beginSelectionPreview(clientX, clientY)
        updateSelectionPreview(clientX, clientY)
      },
      onMove: (clientX, clientY) => {
        updateSelectionPreview(clientX, clientY)
      },
      onBoxEnd: (clientX, clientY, moved) => {
        finishSelection(clientX, clientY, 'replace', !moved)
      },
      onTap: (clientX, clientY) => {
        selectionStartCanvas = this.viewportToCanvas({
          x: clientX,
          y: clientY
        })
        selectionStartWcs = this.screenToWorld(selectionStartCanvas)
        finishSelection(clientX, clientY, 'replace', true)
      },
      onAbort: () => {
        resetSelectionDrag()
      }
    })

    const openDoubleClickedEntity = (e: MouseEvent) => {
      if (!this.isMouseSelectionGesture(e)) return
      if (!canHandleSelectionGesture()) return
      if (!this.entitySelectionEnabled) return
      if (AcApDocManager.instance.curDocument.openMode !== AcEdOpenMode.Write) {
        return
      }
      void this.openPickedEntityEditor(e)
    }
    this.canvas.addEventListener('dblclick', openDoubleClickedEntity, {
      signal: viewDomSignal
    })
    // Do not let the browser menu interrupt a right-button selection drag or
    // a navigation gesture (e.g. right-button orbit in 3D).
    this.canvas.addEventListener(
      'contextmenu',
      e => {
        if (
          this.isMouseSelectionGesture(e) ||
          this.isMouseNavigationGesture(e)
        ) {
          e.preventDefault()
        }
      },
      { signal: viewDomSignal }
    )
    let lastAuxClick:
      | { button: number; x: number; y: number; time: number }
      | undefined
    this.canvas.addEventListener(
      'auxclick',
      e => {
        if (!this.isMouseSelectionGesture(e)) {
          lastAuxClick = undefined
          return
        }
        e.preventDefault()
        if (
          lastAuxClick?.button === e.button &&
          e.timeStamp - lastAuxClick.time <= 500 &&
          Math.hypot(e.clientX - lastAuxClick.x, e.clientY - lastAuxClick.y) < 4
        ) {
          lastAuxClick = undefined
          openDoubleClickedEntity(e)
        } else {
          lastAuxClick = {
            button: e.button,
            x: e.clientX,
            y: e.clientY,
            time: e.timeStamp
          }
        }
      },
      { signal: viewDomSignal }
    )
    // When using OrbitControls in THREE.js, it attaches its own event listeners to the DOM elements,
    // such as the canvas or the entire document. This can interfere with other event listeners you
    // add, including the keydown event. Scope to this view's container so host-page shortcuts
    // (and post-destroy key presses) are not captured.
    // Capture phase so Ctrl+9 still reaches us when focus is in viewer chrome
    // (ribbon / status bar) outside the canvas container.
    document.addEventListener(
      'keydown',
      (e: KeyboardEvent) => {
        if (!this.isActiveManagedView()) return
        if (AcEdViewKeyHandler.isCommandLineToggleShortcut(e)) {
          if (!this.isCommandLineToggleEventAllowed(e)) return
          this._keyHandler.handleKeyDown(e)
          return
        }
        if (!this.isShortcutEventInsideViewer(e)) return
        this._keyHandler.handleKeyDown(e)
      },
      { capture: true, signal: viewDomSignal }
    )
    this._onLayoutSwitched = args => {
      if (!this.isActiveManagedView()) return
      const layoutDb = (args.layout as { database?: { objectId?: string } })
        .database
      const currentDb = (
        AcApDocManager as unknown as {
          _instance?: { curDocument?: { database?: object } }
        }
      )._instance?.curDocument?.database
      if (layoutDb && currentDb && layoutDb !== currentDb) {
        return
      }
      const btrId = args.layout.blockTableRecordId
      // "First visit" is tracked separately from view existence because
      // `addLayout` pre-creates an `AcTrLayoutView` for every layout in
      // the DWG at load time — `_layoutViewManager.has(btrId)` is
      // therefore `true` even for layouts the user has never focused
      // on, and "first visit" computed from it would always be false.
      // We use a dedicated set instead, marked here on first switch and
      // also from `markLayoutAsInitialized` when the document opens
      // straight into a layout (AcApDocManager has already framed it).
      // Each AcTrLayoutView owns its own camera, so on subsequent
      // visits the previous camera state is naturally restored and we
      // must NOT zoom-to-fit again — that would be jarring and
      // diverges from how AutoCAD preserves per-tab view state.
      const isFirstVisit = !this._initializedLayouts.has(btrId)
      this._initializedLayouts.add(btrId)

      // Measurement HTML overlays are layout-scoped via `layoutId`.
      // Switching layouts only updates visibility (see
      // {@link AcTrHtmlTransientManager.setActiveLayoutId} from the
      // `activeLayoutBtrId` setter below) — overlays are not deleted, so
      // returning to a layout restores its measurements. Entity selection
      // is intentionally **not** cleared here: it is entity-id-based and
      // the same entity stays selected wherever it is rendered.
      this.activeLayoutBtrId = btrId
      this.createLayoutViewIfNeeded(btrId)
      this.loadLayoutEntitiesIfNeeded(btrId)
      this.refreshCanvasBackgroundForActiveLayout()
      this._isDirty = true

      if (isFirstVisit) {
        this.applyInitialZoom(btrId, args.layout)
      }
    }
    acdbHostApplicationServices().layoutManager.events.layoutSwitched.addEventListener(
      this._onLayoutSwitched
    )

    this._css2dRenderer = new CSS2DRenderer()
    this._css2dRenderer.setSize(this.width, this.height)
    this._css2dRenderer.domElement.style.position = 'absolute'
    this._css2dRenderer.domElement.style.top = '0px'
    this._css2dRenderer.domElement.style.left = '0px'
    this._css2dRenderer.domElement.style.pointerEvents = 'none'
    // Below command line / mobile chrome / dialogs; above the WebGL canvas.
    this._css2dRenderer.domElement.style.zIndex = String(
      ML_UI_Z_CANVAS_HTML_OVERLAY
    )
    this._css2dRenderer.domElement.style.maxWidth = '100%'
    this._css2dRenderer.domElement.style.maxHeight = '100%'
    container.appendChild(this._css2dRenderer.domElement)

    this._ucsIconOverlay = new AcApUcsIconOverlay(container)
    this._ucsIconController = new AcApUcsIconController(
      this,
      this._ucsIconOverlay,
      container,
      {
        canWrite: () => {
          const doc = AcApDocManager.tryGetInstance()?.curDocument
          return !!doc && doc.openMode >= AcEdOpenMode.Write
        },
        getDatabase: () =>
          this._renderer.context.database ??
          AcApDocManager.tryGetInstance()?.curDocument?.database
      }
    )
    this._viewCubeCompassOverlay = new AcApViewCubeCompassOverlay(container)
    this._viewCubeCompassController = new AcApViewCubeCompassController(
      this._viewCubeCompassOverlay,
      {
        getViewOrientation: () => this.getViewCubeOrientation(),
        setViewOrientation: (orientation, options) =>
          this.applyViewCubeOrientation(orientation, options),
        endViewCubeGesture: () => {
          this._viewCubeGesturePivot = null
          this.activeLayoutView?.endNavigation()
        },
        isModelSpace: () => this.isModelSpaceLayout(),
        isFreeOrbitEnabled: () => this.isFreeOrbit,
        // Desktop-only chrome: hide on handheld devices even when preferred.
        // Uses device heuristics, not viewport width, so narrowing a desktop
        // window does not hide the compass.
        isCompassEnabled: () =>
          AcApSettingManager.instance.isShowViewCubeCompass &&
          !acedIsHandheldDevice(),
        getWidth: () => this.width,
        getCanvas: () => this.canvas,
        getDatabase: () =>
          this._renderer.context.database ??
          AcApDocManager.tryGetInstance()?.curDocument?.database
      }
    )
    this._onViewCubeLocaleChanged = () => {
      this._viewCubeCompassController?.refreshLabels()
    }
    AcApI18n.events.localeChanged.addEventListener(
      this._onViewCubeLocaleChanged
    )
    this._onUcsChanged = (args: AcApUcsChangedEventArgs) => {
      // Prefer the database bound to this canvas — not curDocument — so
      // compare / overlay views only follow UCS changes for their drawing.
      const db = this._renderer.context.database
      if (db && args.database !== db) return

      // Apply VPORT viewTwistAngle when UCSFOLLOW wrote a PLAN twist (or the
      // drawing already stores a DVIEW twist). Skip during grip preview.
      if (
        !AcApUcsService.isDisplayPreviewActive(db) &&
        this._layoutViewManager?.activeLayoutView
      ) {
        const vport = db?.tables.viewportTable.getActiveVport()
        const twist = vport?.viewTwistAngle
        if (typeof twist === 'number' && Number.isFinite(twist)) {
          this.activeLayoutView.viewTwistAngle = twist
        }
      }
      this._ucsIconOverlay?.update(this)
      this._ucsIconController?.sync()
      this._viewCubeCompassController?.sync()
      this._isDirty = true
    }
    AcApUcsService.events.ucsChanged.addEventListener(this._onUcsChanged)

    this._missedImages = new Map()
    this._layoutViewManager = new AcTrLayoutViewManager()
    this._progressiveOpenFit = new AcTrProgressiveOpenFitController(
      (box, margin) => {
        this.zoomTo(box, margin ?? 1.1)
      }
    )
    this._entityDisplay = new AcTrEntityDisplayController(layerName =>
      this.resolveLayerInfo(layerName)
    )
    this.initialize()
    this.onWindowResize()
    this._isDirty = true
    this._htmlDirty = false
    this.startAnimationLoop()
    this._numOfEntitiesToProcess = 0
    this.resetDeferredGeometryQueue()
  }

  private getPointerSelectionAction(e: MouseEvent) {
    return this.getSelectionActionFromEvent(e, 'add')
  }

  /**
   * Initializes the viewer after renderer and camera are created.
   *
   * This method sets up the initial cursor and can be overridden by child classes
   * to add custom initialization logic.
   *
   * @protected
   */
  initialize() {
    // This method is called after camera and render are created.
    // Children class can override this method to add its own logic
    this.setCursor(AcEdCorsorType.Crosshair)
    this._onCommandWillStartHitTest = args => {
      this.htmlTransientManager.setHitTestEnabled(false)
      this._ucsIconController?.clearSelection()
      // Starting any command except PAN itself leaves the transient pan tool
      // and restores the selection cursor (AutoCAD behavior). Without this a
      // drawing command launched from the ribbon keeps the grab cursor and
      // left-drag keeps panning instead of picking points.
      if (
        this.mode === AcEdViewMode.PAN &&
        args.command.globalName.toLowerCase() !== 'pan'
      ) {
        this.mode = AcEdViewMode.SELECTION
        this.setCursor(AcEdCorsorType.Crosshair)
      }
    }
    this._onCommandEndedHitTest = () => {
      this.htmlTransientManager.setHitTestEnabled(true)
    }
    this.editor.events.commandWillStart.addEventListener(
      this._onCommandWillStartHitTest
    )
    this.editor.events.commandEnded.addEventListener(
      this._onCommandEndedHitTest
    )
  }

  /**
   * Gets the current view mode (selection or pan).
   *
   * @returns The current view mode
   * @inheritdoc
   */
  get mode() {
    const activeLayoutView = this.activeLayoutView
    return activeLayoutView ? activeLayoutView.mode : AcEdViewMode.SELECTION
  }

  /**
   * Sets the view mode (selection or pan).
   *
   * @param value - The view mode to set
   */
  set mode(value: AcEdViewMode) {
    this.activeLayoutView.mode = value
  }

  /** Whether the active layout supports free-orbit navigation. */
  get canOrbit(): boolean {
    return this.isModelSpaceLayout()
  }

  /** Whether right-drag (or one-finger touch) rotates the active camera. */
  get isFreeOrbit(): boolean {
    return this.activeLayoutView?.freeOrbitEnabled ?? false
  }

  override get mouseBindingMode() {
    return this.isFreeOrbit ? '3d' : '2d'
  }

  override isPlanView(): boolean {
    return this.activeLayoutView?.isPlanView() ?? true
  }

  override cursorPosition3d(): AcGePoint3d | undefined {
    const layoutView = this.activeLayoutView
    if (!layoutView || layoutView.isPlanView() || !this.hasCursorPos) {
      return undefined
    }
    // Same work plane as {@link AcTrBaseView.screenToWorld} so the status bar
    // matches where 2D commands / grips resolve under free orbit.
    return layoutView.screenToWorkPlane(this.curMousePos)
  }

  override screenToPlane(
    canvasPoint: AcGePoint2dLike,
    through: AcGePoint3dLike
  ): AcGePoint3dLike | undefined {
    if (!this.isPlanView()) {
      return this.activeLayoutView?.screenToPlane(canvasPoint, through)
    }
    return super.screenToPlane(canvasPoint, through)
  }

  /** Enables 3D navigation, or returns to the XY plane when disabled. */
  setFreeOrbitEnabled(enabled: boolean): void {
    if (enabled && !this.canOrbit) return
    const layoutView = this.activeLayoutView
    if (layoutView.freeOrbitEnabled === enabled) return
    const pivot = enabled ? this.getSelectionOrbitPivot() : undefined
    layoutView.setFreeOrbitEnabled(enabled, pivot)
    this._viewCubeGesturePivot = null
    this._viewCubeCompassController?.sync()
    this.events.viewChanged.dispatch()
  }

  /**
   * Enables or disables OrbitControls on the active layout view.
   *
   * @param enabled - When false, pan and zoom are disabled (e.g. while the
   *   snap loupe is tracking a long-press).
   */
  override setNavigationEnabled(enabled: boolean) {
    const layoutView = this.activeLayoutView
    if (layoutView) layoutView.enabled = enabled
  }

  /**
   * Shows or hides the screen-fixed snap loupe overlay viewport.
   *
   * @param state - Loupe screen rectangle and world box, or `null` to hide.
   */
  override setSnapLoupe(state: AcEdSnapLoupeViewState | null) {
    const overlay = this.activeLayoutView?.overlayViewport
    if (!overlay) return
    if (!state) {
      overlay.visible = false
      this._isDirty = true
      return
    }
    overlay.setScreenRect(state.x, state.y, state.size, state.size)
    overlay.setViewBox(state.viewBox)
    overlay.visible = true
    this._isDirty = true
  }

  /**
   * Gets the Three.js renderer wrapper used for CAD rendering.
   *
   * @returns The renderer instance
   */
  get renderer() {
    return this._renderer
  }

  /** Grip point manager for the view (Write mode only). */
  get gripManager() {
    return this._gripManager
  }

  /**
   * Gets whether the WebGL scene needs to be re-rendered.
   *
   * Camera, CAD entities, and WebGL transients set this flag. CSS2D / HTML
   * overlay mutations should use {@link isHtmlDirty} instead so a badge or
   * markup DOM change does not clear and redraw the drawing.
   *
   * @returns True if the WebGL view is dirty and needs re-rendering
   */
  get isDirty() {
    return this._isDirty
  }

  /** Number of successful WebGL layout render passes since view creation. */
  get sceneRenderCount() {
    return this._sceneRenderCount
  }

  /** Number of failed WebGL layout render passes since view creation. */
  get sceneRenderFailureCount() {
    return this._sceneRenderFailureCount
  }

  /** Number of logged entity-conversion and deferred-geometry failures. */
  get entityGeometryFailureCount() {
    return this._entityGeometryFailureCount
  }

  /**
   * True while batch conversion or deferred glyph/group geometry is still
   * running.
   *
   * Parsing can report 100% before this reaches zero; callers that need a
   * fully drawable scene (export, scripted zoom) should wait on this (as
   * {@link waitUntilIdle} / {@link zoomToFitDrawing} do).
   *
   * The open-file progress overlay uses this when
   * {@link AcApOpenDatabaseOptions.progressiveRendering} is off, so
   * "Rendering drawing ..." stays up until deferred glyph jobs finish.
   * When progressive rendering is on, the overlay hides at CONVERSION `END`
   * and does not wait on this flag (pan/zoom enabled while convert continues).
   * Deprecated `waitForTextGeometry` no longer selects this gate.
   *
   * The deferred queue has to be part of the gate, not just the running job
   * count: since the pump yields its budget back to the macrotask queue, work
   * can sit in `_deferredGeometryQueue` while no job is currently running. The
   * queue being non-empty is busy even when `_pendingGeometryJobs` is already
   * zero (phase 2.8: without this, `waitUntilIdle` and the open-file overlay
   * reported a settled scene with glyph/INSERT geometry still queued).
   */
  get isProcessingEntities() {
    return (
      this._numOfEntitiesToProcess > 0 ||
      this._pendingGeometryJobs > 0 ||
      this._deferredGeometryQueue.length > 0 ||
      this._deferredGeometryActive > 0 ||
      this._deferredGroupJobs > 0 ||
      this._deferredGlyphJobs > 0 ||
      this._entityUpdateQueue.isBusy ||
      // Phase 2.9: registered-but-not-yet-queued work. `_loadingLayouts` and
      // `_convertingLayers` are the two fire-and-forget entry points that hold
      // their set before the first `batchConvert`; `_sceneWork` tokens cover
      // the rest (open stream, export pass, drain tail).
      this._loadingLayouts.size > 0 ||
      this._convertingLayers.size > 0 ||
      this._sceneWork.isBusy
    )
  }

  /**
   * True while the entity convert queue / {@link batchConvert} is still
   * draining. Does **not** include deferred glyph/INSERT geometry jobs.
   */
  get isConvertingEntities() {
    return this._numOfEntitiesToProcess > 0 || this._entityUpdateQueue.isBusy
  }

  /**
   * Snapshot of what still keeps {@link isProcessingEntities} true.
   *
   * OPENPROF prints this while the open overlay is held, so a drawing stuck on
   * "Rendering drawing ..." can be attributed to linework convert versus
   * deferred glyph/INSERT geometry (text/font work), instead of guessing.
   */
  getOpenConvertStats() {
    return {
      pendingEntities: this._numOfEntitiesToProcess,
      convertQueued: this._convertQueue.length,
      deferredQueued: this._deferredGeometryQueue.length,
      deferredActive: this._deferredGeometryActive,
      pendingGeometryJobs: this._pendingGeometryJobs,
      deferredGroupJobs: this._deferredGroupJobs,
      deferredGlyphJobs: this._deferredGlyphJobs,
      claimedObjects: this._claimedConvertObjectIds.size,
      pendingEntityUpdates: this._entityUpdateQueue.pendingCount,
      staleConvertRejections: { ...this._staleConvertRejections }
    }
  }

  /**
   * Coalescing counters of the render-update queue.
   *
   * Exposed so a bulk edit can be attributed: `waveCount` near 1 for a
   * 50,000-entity MOVE means the fan-out was merged instead of producing
   * 50,000 pipelines, and `pendingHighWatermark` is the queue's peak depth.
   */
  get entityUpdateStats() {
    return this._entityUpdateQueue.getStats()
  }

  /**
   * Waits until the view holds no queued convert / deferred geometry work.
   *
   * This is **queue idleness**, not scene completeness. It answers "is every
   * queue this view can see empty", which excludes work that has been
   * registered but not enqueued yet — a document open that has not streamed
   * every entity, a layout whose block table record is still being collected,
   * an export pass that has not scheduled its convert. Use
   * {@link waitUntilSceneReady} when the caller needs the drawing to be
   * *complete* (export, scripted commands, assertions on entity ids or the
   * spatial index).
   *
   * @param timeoutMs - Maximum wait; returns `false` on timeout (default 60s).
   * @returns `true` when idle, `false` if still busy after the timeout.
   */
  async waitUntilIdle(timeoutMs = 60_000): Promise<boolean> {
    const deadline = Date.now() + Math.max(0, timeoutMs)
    // Require two consecutive idle samples so a brief gap between convert
    // batches / deferred jobs does not look like a finished scene.
    let idleStreak = 0
    for (;;) {
      if (!this.isProcessingEntities) {
        idleStreak++
        if (idleStreak >= 2) {
          return true
        }
      } else {
        idleStreak = 0
      }
      if (Date.now() > deadline) {
        return !this.isProcessingEntities
      }
      await new Promise<void>(resolve => setTimeout(resolve, 16))
    }
  }

  /**
   * Registers one piece of scene-changing work that is not yet visible to the
   * queue counters.
   *
   * Call this from the point where work is *accepted* (before any `await` or
   * `void` dispatch) and release it once the work is either queued or finished.
   * While a token is held, both {@link isProcessingEntities} and
   * {@link waitUntilSceneReady} report busy, which is what removes the need for
   * "sleep 500ms after open" style workarounds.
   *
   * @param label - Why the work is pending; aggregated in
   *   {@link getSceneReadiness} so a stuck scene can be attributed.
   * @returns Idempotent release function.
   */
  beginSceneWork(label: string) {
    return this._sceneWork.begin(label)
  }

  /**
   * Current scheduling configuration (a copy; mutate through the setter).
   *
   * Exists for the phase 2.9 latency A/B: one browser session toggles the two
   * phase 2.8 scheduling changes and the 300/64/32 ms slice budgets without a
   * rebuild. Production code never calls the setter.
   */
  get latencyExperiment(): AcTrLatencyExperimentOptions {
    return { ...this._latencyExperiment }
  }

  /**
   * Overrides scheduling knobs for this view.
   *
   * Intended for regression experiments only. The defaults in
   * {@link DEFAULT_LATENCY_EXPERIMENT} are the production values and are not
   * changed by this method.
   *
   * @param options - Partial override; omitted keys keep their current value.
   */
  setLatencyExperiment(options: Partial<AcTrLatencyExperimentOptions>) {
    this._latencyExperiment = { ...this._latencyExperiment, ...options }
  }

  /**
   * Current convert-wave pacing configuration (a copy).
   *
   * Disabled by default. Enabled, the update path leaves the task between
   * convert slices so a bulk MOVE cannot hold the main thread for its whole
   * duration; disabled, nothing changes at all.
   */
  get convertSchedulerOptions(): AcTrConvertSchedulerOptions {
    return {
      enabled: this._convertScheduler.enabled,
      budgetMs: this._convertScheduler.budgetMs
    }
  }

  /**
   * Overrides convert-wave pacing for this view.
   *
   * Intended for A/B and regression runs; production leaves the default
   * ({@link ACTR_CONVERT_SCHEDULER_DEFAULT}) in place.
   *
   * @param options - Partial override; omitted keys keep their current value.
   */
  setConvertScheduler(options: Partial<AcTrConvertSchedulerOptions>) {
    this._convertScheduler.configure(options)
  }

  /** Counters for the last convert waves; see {@link AcTrConvertSchedulerStats}. */
  getConversionSchedulerMetrics(): AcTrConvertSchedulerStats {
    return this._convertScheduler.stats
  }

  /** Zeroes {@link getConversionSchedulerMetrics} without changing the options. */
  resetConversionSchedulerMetrics() {
    this._convertScheduler.resetStats()
  }

  /**
   * Marks the start of a document open and closes the previous lifecycle.
   *
   * Resetting here is what makes a failed or replaced open safe: tokens held by
   * the old document are dropped with the old epoch instead of keeping the new
   * scene permanently "busy", and a `waitUntilSceneReady` that was waiting on
   * the old drawing restarts against the new one.
   *
   * @returns Release for the whole open; the caller drops it once the database
   *   parse and the entity-registration stream are both finished, which is when
   *   the convert counters take over.
   */
  beginDocumentOpen() {
    this._sceneWork.reset()
    return this._sceneWork.begin('document-open')
  }

  /**
   * One synchronous snapshot of what still stands between the current scene
   * and a completely loaded drawing.
   *
   * The check has three layers, cheapest first:
   *
   * 1. Queue/token counters — anything the view has accepted but not finished.
   * 2. Database coverage for the checked layout: every drawable entity in that
   *    block table record must be either in the scene or still scheduled
   *    (`hasEntity` / claimed / erased tombstone). This is the layer that
   *    catches work no counter can see.
   * 3. Spatial-index coverage: an id drawn but not indexed makes box
   *    selection and extents disagree with the rendered picture.
   *
   * @param options - `layoutBtrId` defaults to the active layout;
   *   `sampleLimit` caps how many missing ids are reported.
   */
  getSceneReadiness(options?: {
    layoutBtrId?: AcDbObjectId
    sampleLimit?: number
  }): AcTrSceneReadiness {
    const sampleLimit = Math.max(1, options?.sampleLimit ?? 8)
    const snapshot = this._sceneWork.snapshot()
    const readiness: AcTrSceneReadiness = {
      ready: false,
      reasons: [],
      epoch: snapshot.epoch,
      pendingSceneWork: snapshot.pending,
      sceneWorkByLabel: snapshot.byLabel,
      layoutLoadsInFlight: this._loadingLayouts.size,
      layerConvertsInFlight: this._convertingLayers.size,
      claimedObjects: this._claimedConvertObjectIds.size,
      missingFromScene: [],
      missingFromSceneCount: 0,
      missingFromIndexSamples: [],
      unindexedInScene: 0,
      sceneObjectIds: 0,
      spatialIndexIds: 0,
      checkedLayoutId: ''
    }

    if (this._numOfEntitiesToProcess > 0) {
      readiness.reasons.push(`pending-entities:${this._numOfEntitiesToProcess}`)
    }
    if (this._pendingGeometryJobs > 0) {
      readiness.reasons.push(`deferred-jobs:${this._pendingGeometryJobs}`)
    }
    if (!readiness.reasons.length && this.isProcessingEntities) {
      readiness.reasons.push('queue-busy')
    }
    if (readiness.reasons.length > 0) return readiness

    // Layer 2/3 only when the counters are clean: both walk the scene, and a
    // poll that still has convert work would pay that cost twice.
    const layoutBtrId = options?.layoutBtrId ?? this.activeLayoutBtrId
    readiness.checkedLayoutId = String(layoutBtrId ?? '')
    const sceneIds = this._scene.collectObjectIds(new Set<string>())
    readiness.sceneObjectIds = sceneIds.size

    const db = AcApDocManager.instance.curDocument?.database
    const blockTableRecord = layoutBtrId
      ? db?.tables.blockTable.getIdAt(layoutBtrId)
      : undefined
    if (blockTableRecord) {
      // Only ids actually drawn count as covered here. `isEntityConvertScheduled`
      // would also accept a retained convert claim, and claims are kept after a
      // successful commit (they are the "already handled" marker export dedup
      // relies on), so trusting them would let a stale claim hide an entity the
      // scene cannot draw — the exact failure this layer exists to catch. The
      // counters above already proved nothing is queued or converting, so no
      // claim reaching this point can still be in flight.
      const missing = this._entityDisplay.collectMissingEntitiesForExport(
        blockTableRecord,
        objectId => this.hasEntity(objectId),
        false
      )
      readiness.missingFromSceneCount = missing.length
      for (
        let i = 0;
        i < missing.length && readiness.missingFromScene.length < sampleLimit;
        i++
      ) {
        readiness.missingFromScene.push(String(missing[i].objectId))
      }
      if (missing.length > 0) {
        readiness.reasons.push(`not-in-scene:${missing.length}`)
      }
    }

    const layout = this._scene.layouts.get(layoutBtrId)
    if (layout) {
      // Root-level ids only. `spatialIndexIds` flattens the hierarchy, so an
      // INSERT whose child index was materialised by an earlier box query is
      // represented by its children and its own id disappears — using that view
      // here would report a settled scene as unindexed as soon as anything
      // searched the index.
      const indexed = layout.spatialIndexRootIds
      readiness.spatialIndexIds = indexed.length
      // Set lookups, not `Array.includes`: this runs on every poll, and a
      // quadratic scan of 50,000 ids per sample is a main-thread stall the
      // readiness check itself would be responsible for.
      const indexedSet = new Set(indexed)
      let unindexed = 0
      for (let i = 0; i < indexed.length; i++) {
        if (!sceneIds.has(indexed[i])) unindexed++
      }
      readiness.unindexedInScene = unindexed
      // Drawables the index cannot answer for: every scene id of this layout
      // should be reachable from the index once the scene is settled.
      const layoutSceneIds = layout.collectObjectIds(new Set<string>())
      let missingFromIndex = 0
      for (const objectId of layoutSceneIds) {
        if (indexedSet.has(objectId)) continue
        missingFromIndex++
        if (readiness.missingFromIndexSamples.length < sampleLimit) {
          readiness.missingFromIndexSamples.push(objectId)
        }
      }
      if (missingFromIndex > 0) {
        readiness.reasons.push(`not-indexed:${missingFromIndex}`)
      }
    }

    readiness.ready = readiness.reasons.length === 0
    return readiness
  }

  /**
   * Waits until the scene is actually complete for the checked layout.
   *
   * Unlike {@link waitUntilIdle}, this does not return while work is registered
   * but unqueued, and it verifies the database → scene → spatial-index chain
   * before answering. Two consecutive ready samples are required so a gap
   * between convert slices cannot pass as completion.
   *
   * The wait restarts from a fresh sample set when the scene lifecycle epoch
   * changes (document closed / replaced), so a caller waiting on a drawing that
   * gets replaced waits for the *new* document instead of the old counters.
   *
   * @param options - `timeoutMs` (default 120s), `layoutBtrId` (defaults to the
   *   active layout), `sampleLimit` for the reported missing-id sample.
   * @returns The final readiness snapshot; `ready === false` on timeout.
   */
  async waitUntilSceneReady(options?: {
    timeoutMs?: number
    layoutBtrId?: AcDbObjectId
    sampleLimit?: number
  }): Promise<AcTrSceneReadiness> {
    const deadline = Date.now() + Math.max(0, options?.timeoutMs ?? 120_000)
    let streak = 0
    let epoch = this._sceneWork.epoch
    let readiness = this.getSceneReadiness(options)
    for (;;) {
      if (this._sceneWork.epoch !== epoch) {
        // Document replaced mid-wait: previous lifecycle is gone, wait for the
        // new one from scratch rather than accepting stale counters.
        epoch = this._sceneWork.epoch
        streak = 0
      }
      if (readiness.ready) {
        streak++
        if (streak >= 2) return readiness
      } else {
        streak = 0
      }
      if (Date.now() > deadline) return readiness
      await new Promise<void>(resolve => setTimeout(resolve, 16))
      readiness = this.getSceneReadiness(options)
    }
  }

  /**
   * Lifecycle counters of the shared block-template batches in this scene.
   *
   * `created`/`reused`/`emptied`/`evicted`/`disposed` plus the miss-reason
   * counters name which cache key missed and why, so a growing geometry count
   * can be attributed to a new template UUID, a material split, an origin
   * split or a batch that stayed empty — instead of being inferred from the
   * renderer's total.
   */
  getSharedBatchMetrics(): AcTrSharedBatchLifecycleMetrics {
    return this._scene.getSharedBatchMetrics()
  }

  /**
   * Aggregated packed-slot lifecycle counters (phase 2.11).
   *
   * Slots are per `_geometryInfo` record, so this is the only view that can tell
   * "the batch table grew" from "the batch table churned": `slotCapacity` is the
   * table length, `freeListSize` the ids awaiting reuse, and
   * `inactiveBoundingBoxes` / `retainedHiddenSnapshots` the metadata a freed
   * record must no longer hold.
   */
  getSlotLifecycleMetrics(): AcTrBatchSlotLifecycleTotals {
    return this._scene.getSlotLifecycleMetrics()
  }

  /** One entry per registered shared batch, with layer attribution. */
  getSharedBatchEntries(): AcTrSharedBatchEntry[] {
    return this._scene.getSharedBatchEntries()
  }

  /** Returns every shared batch created since the last clear, with its reason. */
  getSharedBatchCreateLog() {
    return this._scene.getSharedBatchCreateLog()
  }

  /**
   * Turns on per-miss classification of shared batch creations.
   *
   * Off by default: the material/kind scan is O(cached keys) per created batch,
   * which is negligible for a handful of block templates and quadratic on a
   * drawing with thousands of distinct materials.
   */
  setSharedBatchDiagnostics(enabled: boolean) {
    this._scene.setSharedBatchDiagnostics(enabled)
  }

  /**
   * Releases shared batches that have been empty past the grace period.
   *
   * Must run at a settle boundary, never from inside a removal pass: a batch
   * emptied by `ERASE` is refilled by the `Undo` one wave later, and the grace
   * period in the batched group is what keeps that from disposing and
   * rebuilding the same instance buffers every round.
   *
   * @param graceMs - Override for
   *   {@link AcTrBatchedGroup.SHARED_BATCH_EMPTY_GRACE_MS}; tests use `0` for
   *   immediate reclamation.
   */
  sweepEmptySharedBatches(graceMs?: number): AcTrSharedBatchSweepResult {
    const result = this._scene.sweepEmptySharedBatches(graceMs)
    if (result.retryInMs > 0) this.scheduleSharedBatchSweep(result.retryInMs)
    return result
  }

  /**
   * Schedules one deferred empty-batch sweep.
   *
   * The deferred pass is what brings a settled scene's empty-batch count to
   * zero: a batch that went empty during an `ERASE` stays registered for the
   * grace period so the `Undo` can reuse its slots, and then has to be released
   * even though no further edit arrives to trigger a sweep.
   *
   * @param delayMs - Override for the first run (used by the grace retry).
   * @param retriesLeft - How many times to retry while the view is still busy,
   *   so a sweep that lands mid-convert is not silently dropped.
   */
  private scheduleSharedBatchSweep(delayMs = 0, retriesLeft = 8) {
    if (this._sharedBatchSweepTimer !== null) return
    this._sharedBatchSweepTimer = setTimeout(() => {
      this._sharedBatchSweepTimer = null
      if (this.isProcessingEntities) {
        if (retriesLeft > 0) this.scheduleSharedBatchSweep(250, retriesLeft - 1)
        return
      }
      const result = this._scene.sweepEmptySharedBatches()
      if (result.retryInMs > 0) {
        this.scheduleSharedBatchSweep(result.retryInMs, retriesLeft)
      }
    }, delayMs)
  }

  /**
   * Whether entity conversion during document open is deferred for progressive display.
   */
  get progressiveRendering() {
    return this._progressiveRendering
  }
  set progressiveRendering(value: boolean) {
    this._progressiveRendering = value
    this.resetProgressiveOpenStats()
  }

  /**
   * When true, the current open draws text in the background: the open
   * overlay hides once linework is converted, and text that lands afterwards
   * repaints at {@link TEXT_STREAM_PAINT_INTERVAL_MS} instead of the slower
   * under-overlay cadence. See {@link AcApOpenDatabaseOptions.textLoading}.
   */
  get backgroundTextLoading() {
    return this._backgroundTextLoading
  }
  set backgroundTextLoading(value: boolean) {
    this._backgroundTextLoading = value
  }

  /**
   * When true, deferred glyph / text-bearing INSERT jobs queue up but do not
   * run. {@link AcApDocManager} sets it while `db.read` is still streaming
   * entities in a background-text open, so linework gets the main thread
   * first: text layout and font parsing interleaved with the read otherwise
   * push the first frame out by seconds once fonts arrive early. Text-style
   * font downloads still start as soon as a job is queued, so the network
   * time overlaps the read. Clearing it starts the queued jobs.
   */
  get holdDeferredGeometry() {
    return this._holdDeferredGeometry
  }
  set holdDeferredGeometry(value: boolean) {
    if (this._holdDeferredGeometry === value) {
      return
    }
    this._holdDeferredGeometry = value
    if (!value) {
      this.pumpDeferredGeometryQueue()
    }
  }

  /**
   * When true, open-time convert includes off/frozen-layer entities.
   */
  get convertInvisibleLayers() {
    return this._convertInvisibleLayers
  }
  set convertInvisibleLayers(value: boolean) {
    this._convertInvisibleLayers = value
  }

  /**
   * When false, entity convert skips cooperative yields and non-progressive
   * mid-open WebGL paints (headless export). Interactive viewers keep this
   * `true` so "Rendering drawing ..." can still refresh the canvas.
   */
  get cooperativeYield() {
    return this._cooperativeYield
  }
  set cooperativeYield(value: boolean) {
    this._cooperativeYield = value
  }

  /**
   * Open-convert counters for OPENPROF / palette (cooperative yields during
   * convert, and throttled mid-open paints). Reset when progressive mode is
   * enabled for an open.
   */
  get progressiveOpenStats() {
    return {
      paintCount: this._progressivePaintCount,
      yieldCount: this._progressiveYieldCount
    }
  }

  private resetProgressiveOpenStats() {
    this._progressivePaintCount = 0
    this._progressiveYieldCount = 0
    this._lastProgressivePaintAt = 0
    this._progressivePaintUrgent = false
    this._progressiveInputPauseUntil = 0
  }

  /**
   * True while a recent canvas pointerdown/wheel asked convert to pause.
   * Does not treat hover mousemove as a pause (that starved convert).
   */
  private isProgressiveGesturePauseActive(): boolean {
    return performance.now() < this._progressiveInputPauseUntil
  }

  /**
   * True when the browser reports pending discrete input (clicks, keys).
   * Continuous events (mousemove) are excluded so hover does not throttle
   * progressive convert.
   */
  private isProgressiveDiscreteInputPending(): boolean {
    const scheduling = (
      navigator as Navigator & {
        scheduling?: {
          isInputPending?: (opts?: { includeContinuous?: boolean }) => boolean
        }
      }
    ).scheduling
    return scheduling?.isInputPending?.() === true
  }

  /**
   * Notes user interaction during progressive convert so paints stay urgent
   * and the drain loop pauses briefly for OrbitControls.
   */
  private noteProgressiveUserInput() {
    if (!this._progressiveRendering || this._numOfEntitiesToProcess <= 0) {
      return
    }
    this._progressivePaintUrgent = true
    this._isDirty = true
    this._progressiveInputPauseUntil =
      performance.now() + AcTrView2d.PROGRESSIVE_INPUT_PAUSE_MS
  }

  /**
   * Yields during progressive convert: honor the time budget; after
   * pointerdown/wheel pause briefly for OrbitControls; on discrete pending
   * input yield once so handlers run without extending the pause window.
   */
  private async progressiveYieldForInput(
    yieldGate: AcCmUiYieldGate | undefined,
    yieldToEventLoop: () => Promise<void>
  ): Promise<void> {
    if (this.isProgressiveGesturePauseActive()) {
      await yieldToEventLoop()
      while (performance.now() < this._progressiveInputPauseUntil) {
        await new Promise<void>(resolve => setTimeout(resolve, 16))
      }
      this._progressiveYieldCount++
      return
    }
    if (this.isProgressiveDiscreteInputPending()) {
      await yieldToEventLoop()
      this._progressiveYieldCount++
      return
    }
    if (!yieldGate) {
      return
    }
    const didYield = await yieldGate.maybeYield(yieldToEventLoop)
    if (didYield) {
      this._progressiveYieldCount++
    }
  }

  /**
   * Enables progressive camera framing while entities are batch-converted at
   * document open. Pair with {@link zoomToFitDrawing} for the final accurate fit.
   */
  beginProgressiveOpenFit() {
    this._progressiveOpenFit.begin(this._numOfEntitiesToProcess)
  }

  /**
   * Disables progressive open framing after the final zoom-to-fit runs.
   */
  endProgressiveOpenFit() {
    this._progressiveOpenFit.end()
  }

  /**
   * Sets whether the WebGL scene needs to be re-rendered.
   *
   * When true, the animation loop also runs CSS2DRenderer so HTML
   * overlays reproject after pan / zoom. HTML-only changes should set
   * {@link isHtmlDirty} instead.
   *
   * @param value - True to mark the WebGL view as needing re-rendering
   */
  set isDirty(value: boolean) {
    this._isDirty = value
  }

  /**
   * Gets whether CSS2D / HTML overlays need a CSS2DRenderer pass.
   *
   * @returns True if HTML overlays changed without a WebGL scene change
   */
  get isHtmlDirty() {
    return this._htmlDirty
  }

  /**
   * Sets whether CSS2D / HTML overlays need a CSS2DRenderer pass.
   *
   * Does not force a WebGL redraw. Camera changes still go through
   * {@link isDirty}, which also refreshes overlay projection.
   *
   * @param value - True to mark HTML overlays as needing a CSS2D pass
   */
  set isHtmlDirty(value: boolean) {
    this._htmlDirty = value
  }

  /**
   * Gets information about missing data during rendering (fonts, images, xrefs).
   *
   * @returns Object containing maps of missing fonts/images and unresolved xrefs
   */
  get missedData() {
    return {
      fonts: this._renderer.missedFonts,
      images: this._missedImages,
      xrefs: this.collectUnresolvedXrefs()
    }
  }

  private collectUnresolvedXrefs() {
    try {
      const db = AcApDocManager.instance?.curDocument?.database
      if (!db) return []
      // Available once @mlightcad/data-model exports getUnresolvedXrefs on the
      // block table (realdwg-web). Soft-detect so older package versions still run.
      const blockTable = db.tables.blockTable as {
        getUnresolvedXrefs?: () => Array<{
          name: string
          pathName: string
          isOverlayReference: boolean
        }>
      }
      if (typeof blockTable.getUnresolvedXrefs !== 'function') {
        return []
      }
      return blockTable.getUnresolvedXrefs().map(btr => ({
        name: btr.name,
        pathName: btr.pathName,
        isOverlay: btr.isOverlayReference
      }))
    } catch {
      return []
    }
  }

  get center() {
    return this.activeLayoutView.center
  }
  set center(value: AcGePoint2d) {
    this.activeLayoutView.center = value
  }

  /**
   * Gets the background color of the view.
   *
   * The color is represented as a 24-bit hexadecimal RGB number, e.g.,
   * `0x000000` for black.
   */
  get backgroundColor() {
    return this._renderer.getClearColor()
  }

  /**
   * Sets the background color of the view.
   *
   * @param value - The background color as a 24-bit hexadecimal RGB number
   */
  set backgroundColor(value: number) {
    this.applyCanvasBackground(value)
  }

  /**
   * Applies AutoCAD LWDISPLAY.
   *
   * - Off: keep fat geometry (if any) and force hairline `linewidth`.
   * - On, geometry already fat: restore authored `linewidth`.
   * - On, scene still on cheap `GL_LINES`: returns `true` so the caller can
   *   run one camera-preserving upgrade regen.
   *
   * @param show - Whether entity lineweights should be displayed
   * @returns `true` when the caller must rebuild line geometry for display-on
   */
  setShowLineWeight(show: boolean): boolean {
    this._renderer.showLineWeight = show
    this._scene.applyShowLineWeight(show)
    this._isDirty = true
    if (!show) {
      return false
    }
    if (this._lineWeightGeometryReady) {
      return false
    }
    return true
  }

  /**
   * Records that the active scene now has fat-line geometry for LWDISPLAY.
   * Call after open-with-display-on or after an upgrade regen.
   */
  markLineWeightGeometryReady() {
    this._lineWeightGeometryReady = true
  }

  /**
   * Applies canvas background colour from layout background sysvars or explicit
   * API calls. Also refreshes ACI-7 foreground inversion via the style
   * manager. Does not touch `COLORTHEME` / UI chrome.
   */
  private applyCanvasBackground(value: number) {
    this._renderer.currentBackgroundColor = value
    this._layerAppearance.refreshTextMaterialsInObjectTree(
      this._scene.internalScene
    )
    // Style-manager changeForeground only updates cache entries; batch
    // containers own private material clones and must be repainted too.
    this._scene.repaintForegroundMaterials(
      acgiForegroundColorForBackground(value)
    )
    // Wipeouts track the canvas background (isBackgroundFill); repaint their
    // batch-owned clones the same way as ACI-7 foreground materials.
    this._scene.repaintBackgroundMaterials(value)
    this.resyncForegroundLayersForBackground()
    if (this._readingMode.isEnabled) {
      this._readingMode.noteLayoutBackground(value)
      this.applyViewClearColor(ACAP_READING_MODE_BACKGROUND)
      return
    }
    this.applyViewClearColor(value)
  }

  /**
   * Updates only the WebGL clear colour and cursor chrome.
   *
   * Reading mode uses this so the white canvas is visual-only and does not
   * repaint cached entity materials via the style manager.
   */
  private applyViewClearColor(value: number) {
    this._renderer.setClearColor(value)
    this.editor.syncCursorBackground(value)
    this._isDirty = true
  }

  /**
   * Rebuilds byLayer materials on ACI-7 (foreground) layers after a canvas
   * background change.
   *
   * The scene traversal above only reaches entity wrappers that still expose
   * `refreshTextMaterials` — but `AcTrBatchedGroup.addEntity` flattens glyph
   * entities into cloned drawable subtrees at add time, so for already-batched
   * layouts it matches nothing and ACI-7 byLayer text kept its build-time
   * colour (white text on a white canvas, #464). Entity-level ACI-7 materials
   * are foreground-tracked and repainted by the style manager, but byLayer
   * materials on an ACI-7 layer were created before the manager knew the
   * layer colour and are not. Re-running the live layer sync — the same path
   * a layer-table colour edit uses, which the #464 workaround exploited —
   * rebuilds them against the background set just above, with foreground
   * tracking attached for subsequent switches.
   */
  private resyncForegroundLayersForBackground() {
    const database = this._renderer.context.database
    if (!database) return
    for (const layer of database.tables.layerTable.newIterator()) {
      if (layer.color?.isForeground) {
        this._layerAppearance.syncFromLiveRecord(layer)
      }
    }
  }

  private isModelSpaceLayout(database?: AcDbDatabase): boolean {
    if (!database) {
      return this.activeLayoutBtrId === this.modelSpaceBtrId
    }
    return isModelSpaceDatabase(database)
  }

  /**
   * Reads the active layout camera orientation for the ViewCube overlay.
   */
  private getViewCubeOrientation() {
    const layoutView = this._layoutViewManager?.activeLayoutView
    if (!layoutView) {
      return {
        directionFromTarget: { x: 0, y: 0, z: 1 },
        up: { x: 0, y: 1, z: 0 }
      }
    }
    const o = layoutView.getViewOrientation()
    return {
      directionFromTarget: {
        x: o.directionFromTarget.x,
        y: o.directionFromTarget.y,
        z: o.directionFromTarget.z
      },
      up: { x: o.up.x, y: o.up.y, z: o.up.z }
    }
  }

  /**
   * Orbit pivot for ViewCube reorientation: rendered selection center when
   * something is selected, otherwise the current orbit target (view center).
   */
  private getViewCubeOrbitPivot(): { x: number; y: number; z: number } {
    const layoutView = this._layoutViewManager?.activeLayoutView
    const target = this.resolveOrbitTarget(layoutView)
    return this.getSelectionOrbitPivot() ?? target
  }

  private getSelectionOrbitPivot(): THREE.Vector3 | undefined {
    const ids = this.selectionSet.ids
    if (ids.length === 0) return undefined

    const box = this._scene.activeLayout?.computeEntityPreviewBoundsBox(ids)
    if (!box || box.isEmpty()) return undefined
    return box.getCenter(new THREE.Vector3())
  }

  private resolveOrbitTarget(layoutView: AcTrLayoutView | null | undefined): {
    x: number
    y: number
    z: number
  } {
    if (!layoutView) {
      return { x: 0, y: 0, z: 0 }
    }
    const target = layoutView.orbitTarget
    return { x: target.x, y: target.y, z: target.z }
  }

  /**
   * Applies a ViewCube orientation to the active layout camera. Plan-view
   * twist is mirrored onto the active model-space VPORT only when
   * {@link AcApViewCubeSetOrientationOptions.persistVportTwist} is set
   * (gesture / animation end), not on every drag frame.
   */
  private applyViewCubeOrientation(
    orientation: {
      directionFromTarget: { x: number; y: number; z: number }
      up: { x: number; y: number; z: number }
    },
    options?: AcApViewCubeSetOrientationOptions
  ) {
    if (!this.canOrbit || (options?.freeOrbitGesture && !this.isFreeOrbit)) {
      return
    }
    const layoutView = this._layoutViewManager?.activeLayoutView
    if (!layoutView) return

    if (!options?.continueGesture || !this._viewCubeGesturePivot) {
      this._viewCubeGesturePivot = this.getViewCubeOrbitPivot()
    }
    if (options?.continueGesture) {
      layoutView.beginNavigation()
    }
    const pivot = this._viewCubeGesturePivot
    layoutView.setViewOrientation(
      {
        directionFromTarget: new THREE.Vector3(
          orientation.directionFromTarget.x,
          orientation.directionFromTarget.y,
          orientation.directionFromTarget.z
        ),
        up: new THREE.Vector3(
          orientation.up.x,
          orientation.up.y,
          orientation.up.z
        )
      },
      pivot
    )

    if (!options?.continueGesture) {
      this._viewCubeGesturePivot = null
      layoutView.endNavigation()
    }

    // Persist plan twist for UCS follow / PLAN round-trip — once per gesture.
    if (
      options?.persistVportTwist &&
      layoutView.isPlanView() &&
      this.activeLayoutBtrId === this.modelSpaceBtrId
    ) {
      const angle = layoutView.viewTwistAngle
      const db = this._renderer.context.database
      const vport = db?.tables.viewportTable.getActiveVport()
      if (db && vport) {
        const opened =
          db.openObjectForWrite<AcDbViewportTableRecord>(vport.objectId) ??
          vport
        opened.viewTwistAngle = angle
      }
    }
    this._isDirty = true
    this.events.viewChanged.dispatch()
  }

  /**
   * Binds the active drawing database on the renderer draw context.
   *
   * Called before document read so layer-table traits are available while layers
   * are appended during open, and again after open to refresh display sysvars.
   */
  bindDrawDatabase(database: AcDbDatabase | undefined): void {
    this._renderer.context.database = database
  }

  /**
   * Re-reads layout background sysvars from the active database. Called after
   * a document is opened so DWG-stored values take effect.
   */
  syncDisplaySysVars(database: AcDbDatabase) {
    this.bindDrawDatabase(database)
    this.applyCanvasBackground(
      readLayoutBackgroundColor(database, this.isModelSpaceLayout(database))
    )
    this.applySelectionEffectColorFromDatabase(database)
    this.editor.syncCursorFromDatabase(database)
    this._readingMode.reapplyIfEnabled()
  }

  /**
   * Applies `SELECTIONEFFECTCOLOR` and refreshes currently selected entities
   * so unbatched / glyph overlays pick up the new tint immediately.
   */
  private applySelectionEffectColorFromDatabase(database: AcDbDatabase) {
    applySelectionEffectColor(database)
    const ids = this.selectionSet.ids
    if (ids.length === 0) {
      this._isDirty = true
      return
    }
    this.unhighlight(ids)
    this.highlight(ids)
  }

  /** Whether transient reading mode is active on this view. */
  get readingModeEnabled() {
    return this._readingMode.isEnabled
  }

  /** Toggles transient reading mode on or off. */
  toggleReadingMode() {
    this._readingMode.toggle()
  }

  /**
   * Enables or disables transient reading mode (black linework, white canvas).
   *
   * @param enabled - When true, snapshots the current canvas background and
   *   forces monochrome display; when false, restores the snapshot and
   *   original entity colors.
   */
  setReadingMode(enabled: boolean) {
    this._readingMode.setEnabled(enabled)
  }

  /**
   * Converts and renders model-space entities from a standalone, independently
   * parsed database (an overlay/reference drawing) into a dedicated
   * {@link AcTrLayout} added directly to the THREE scene.
   *
   * The returned layout is intentionally **not** registered in
   * {@link AcTrScene}'s owner-id-keyed layout map, so it never participates in
   * layout-tab switching, the primary document's layer table/panel, undo
   * stack, or selection set. Toggle visibility via the returned layout's
   * `visible` property, and tear it down by removing `internalObject` from
   * `cadScene.internalScene` and calling `clear()`.
   *
   * Scope: draws top-level geometry, text, hatch, and block-reference
   * (INSERT) entities, including entities that expand to multi-layer groups
   * (dimensions, tables). A multi-layer group stays bucketed under its
   * INSERT's layer — overlay layers are display-only, so per-fragment layer
   * re-parenting (see `handleGroup`) is intentionally not replicated here.
   * Viewports are not supported for overlays and are skipped.
   *
   * @param overlayDb - Input a database parsed independently of the active
   * document (e.g. via `new AcDbDatabase().read(...)`).
   * @returns The layout containing the converted overlay entities.
   */
  async addOverlayEntities(overlayDb: AcDbDatabase): Promise<AcTrLayout> {
    const layout = new AcTrLayout()
    layout.isReference = true
    layout.internalObject.userData.isReference = true
    this._scene.internalScene.add(layout.internalObject)

    for (const layer of overlayDb.tables.layerTable.newIterator()) {
      layout.addLayer({
        name: layer.name,
        isOff: layer.isOff,
        isFrozen: layer.isFrozen,
        color: layer.color
      })
    }

    const previousDatabase = this._renderer.context.database
    this._renderer.context.database = overlayDb
    try {
      const modelSpace = overlayDb.tables.blockTable.modelSpace
      for (const entity of modelSpace.newIterator()) {
        if (entity instanceof AcDbViewport) continue
        try {
          const threeEntity = this.drawEntity(entity, false)
          if (!threeEntity) continue

          threeEntity.objectId = entity.objectId
          threeEntity.ownerId = entity.ownerId
          threeEntity.layerName = entity.layer
          threeEntity.visible = entity.visibility !== false
          if (
            threeEntity instanceof AcTrGroup &&
            (threeEntity as AcTrGroup).isOnTheSameLayer
          ) {
            threeEntity.userData.insertLayerName = threeEntity.layerName
          }
          await this.finishEntityGeometry(threeEntity, false)
          if (
            threeEntity instanceof AcTrGroup &&
            (threeEntity as AcTrGroup).isOnTheSameLayer
          ) {
            // Remap after glyph geometry exists — see same-layer commit path.
            this._inheritedLayerMaterialMapper.remap(
              (threeEntity as AcTrGroup).children,
              '0',
              threeEntity.layerName
            )
          }
          layout.addEntity(threeEntity)
          threeEntity.dispose()
        } catch (error) {
          // One unconvertible entity must not abort the whole overlay.
          log.error(
            `[AcTrView2d] Failed to convert overlay entity ${entity.objectId} (${entity.type}):`,
            error
          )
        }
      }
    } finally {
      this._renderer.context.database = previousDatabase
    }

    return layout
  }

  /**
   * Re-apply canvas background after a layout tab switch using the sysvar for
   * the newly active layout (model or paper space).
   */
  private refreshCanvasBackgroundForActiveLayout() {
    const docManager = AcApDocManager as unknown as {
      _instance?: AcApDocManager
    }
    const database = docManager._instance?.curDocument?.database
    if (!database) return

    const isModelSpace = this.activeLayoutBtrId === this.modelSpaceBtrId
    this.applyCanvasBackground(
      readLayoutBackgroundColor(database, isModelSpace)
    )
  }

  /**
   * The block table record id of the model space
   */
  get modelSpaceBtrId() {
    return this._scene.modelSpaceBtrId
  }
  set modelSpaceBtrId(value: AcDbObjectId) {
    this._scene.modelSpaceBtrId = value
  }

  /**
   * The block table record id associated with the active layout
   */
  get activeLayoutBtrId() {
    return this._scene.activeLayoutBtrId
  }
  set activeLayoutBtrId(value: string) {
    const previous = this._scene.activeLayoutBtrId
    this.ensureLayoutView(value)
    this._layoutViewManager.activeLayoutBtrId = value
    this._scene.activeLayoutBtrId = value
    this.htmlTransientManager.setActiveLayoutId(value)
    this._isDirty = true
    if (previous !== value) {
      // Viewport drill-through hints are layout-local; drop them on switch so
      // grips do not reuse a paper viewport id from the previous sheet.
      this.clearModelEntityViewportHints()
      notifyMeasurementLayoutChanged()
    }
  }

  /**
   * The active layout view
   */
  get activeLayoutView() {
    return this._layoutViewManager.activeLayoutView!
  }

  /**
   * Ensures a scene layout and {@link AcTrLayoutView} exist for `layoutBtrId`.
   *
   * Open framing and picking require an active layout view. Entity streams
   * create scene layouts by owner id, but layout views normally come from
   * `AcDbLayout` dictionary entries — which can point at a stale BTR id while
   * `currentSpaceId` / entities use the real `*Model_Space` handle.
   */
  ensureLayoutView(layoutBtrId: AcDbObjectId) {
    if (!layoutBtrId) return
    this._scene.addEmptyLayout(layoutBtrId)
    this.createLayoutViewIfNeeded(layoutBtrId)
  }

  /**
   * The statistics of the current scene
   */
  get stats() {
    return this._scene.stats
  }

  /**
   * CAD scene graph used for rendering and HTML export.
   */
  get cadScene() {
    return this._scene
  }

  /**
   * Converts drawable entities into the scene before offline export.
   *
   * Interactive viewing skips off/frozen layers for performance; HTML snapshots
   * store layer visibility separately and need full geometry so the exported
   * layer panel can toggle layers on later.
   *
   * When `includeLayouts` is `true` (the default), paper-space tabs the user
   * never visited are registered and converted. When `false`, only model space
   * is converted.
   *
   * Converted geometry remains in the live scene after this call completes.
   */
  async ensureEntitiesConvertedForExport(options?: {
    includeInvisibleLayers?: boolean
    includeLayouts?: boolean
  }) {
    const includeInvisibleLayers = options?.includeInvisibleLayers !== false
    const includeLayouts = options?.includeLayouts !== false
    const db = AcApDocManager.instance.curDocument.database
    const pending: AcDbEntity[] = []

    // Open streams entities through `drainConvertQueue` and claims each id
    // before the scene commit (deferred glyphs / INSERT text). Headless
    // export used to scan here as soon as parse returned, while that drain
    // was still running. Claimed ids are not in the scene yet, so they
    // looked missing and `batchConvert({ forExport: true })` expanded them
    // again — serially, because export convert does not defer glyph work.
    // On a text-heavy drawing that second pass dominates wall time and
    // leaves duplicate geometry in the snapshot. Wait until the open drain
    // has claimed or committed every streamed entity, then skip those ids.
    await this.drainConvertQueue()

    // Paper-space tabs the user never visited exist in the layout table but
    // may be missing from the scene until first switch. HTML export needs
    // every layout's geometry, so register those BTRs before collecting.
    const layoutTable = db.objects?.layout
    if (includeLayouts && layoutTable?.newIterator) {
      for (const layout of layoutTable.newIterator()) {
        const btrId = layout.blockTableRecordId
        if (btrId) {
          this._scene.addEmptyLayout(btrId)
        }
      }
    }

    for (const [layoutBtrId] of this._scene.layouts) {
      if (!includeLayouts && layoutBtrId !== this._scene.modelSpaceBtrId) {
        continue
      }
      const blockTableRecord = db.tables.blockTable.getIdAt(layoutBtrId)
      if (!blockTableRecord) {
        continue
      }
      pending.push(
        ...this._entityDisplay.collectMissingEntitiesForExport(
          blockTableRecord,
          objectId => this.isEntityConvertScheduled(objectId),
          includeInvisibleLayers
        )
      )
    }

    if (pending.length > 0) {
      this._numOfEntitiesToProcess += pending.length
      await this.batchConvert(pending, { forExport: true })
    }

    // Open-time deferred glyph jobs may still be draining even when every
    // entity id is already present (or when nothing was missing for export).
    // Large drawings exceed the 60s default; match the CLI open-idle budget.
    const idle = await this.waitUntilIdle(120_000)
    if (!idle) {
      log.warn(
        '[AcTrView2d] Timed out waiting for deferred geometry before export'
      )
    }

    // Mesh-glyph InstancedMeshes are coalesced on a 16ms timer after idle.
    // HTML snapshot walks layer roots and must see those meshes; do not rely
    // on racing waitUntilIdle against the timer.
    this.flushMeshGlyphWorldBatch()
  }

  /**
   * The internal THREE scene used by this view.
   */
  get internalScene() {
    return this._scene.internalScene
  }

  /**
   * The HTML transient elements manager for placing overlays anchored to world coordinates.
   */
  get htmlTransientManager(): AcTrHtmlTransientManager {
    return this._scene.htmlTransientManager
  }

  /**
   * The internal THREE camera used by current active layout.
   */
  get internalCamera() {
    return this.activeLayoutView?.internalCamera
  }

  /**
   * Sets global ltscale
   */
  set ltscale(scale: number) {
    this._renderer.ltscale = scale
  }

  /**
   * Sets global celtscale
   */
  set celtscale(scale: number) {
    this._renderer.celtscale = scale
  }

  /**
   * @inheritdoc
   */
  screenToWorld(point: AcGePoint2dLike): AcGePoint2d {
    const activeLayoutView = this._layoutViewManager.activeLayoutView
    if (activeLayoutView) {
      return activeLayoutView.screenToWorld(point)
    }
    // No layout camera yet. Screen Y grows downward; invert so orientation
    // consumers (UCS icon axes) stay upright until setActiveLayout runs.
    return new AcGePoint2d(point.x, -point.y)
  }

  /**
   * @inheritdoc
   */
  worldToScreen(point: AcGePoint2dLike): AcGePoint2d {
    const activeLayoutView = this._layoutViewManager.activeLayoutView
    if (activeLayoutView) {
      return activeLayoutView.worldToScreen(point)
    }
    // See screenToWorld — never pass WCS through as CSS pixels (that flips Y).
    return new AcGePoint2d(point.x, -point.y)
  }

  /**
   * @inheritdoc
   */
  zoomTo(box: AcGeBox2d, margin: number = 1.1) {
    const layoutView = this.activeLayoutView
    if (!layoutView) return
    layoutView.zoomTo(box, margin)
    this._isDirty = true
  }

  /**
   * Re-render points with latest point style settings
   * @param displayMode Input display mode of points
   * @param displaySize Input display size of points (`PDSIZE`)
   */
  rerenderPoints(displayMode: number, displaySize: number = 0) {
    const activeLayout = this._scene.activeLayout
    if (activeLayout) {
      activeLayout.rerenderPoints(displayMode, displaySize)
      this._isDirty = true
    }
  }

  /**
   * When open framing waits on {@link zoomToFitDrawing}, show the linework
   * bounds as soon as entity convert drains. The final fit still runs after
   * deferred glyphs so text extents can refine the camera.
   */
  requestOpenLineworkFrame() {
    this._openLineworkFramePending = true
    this.scheduleOpenLineworkFrame()
  }

  private cancelOpenLineworkFrame() {
    this._openLineworkFramePending = false
    if (this._openLineworkFrameTimer != null) {
      clearTimeout(this._openLineworkFrameTimer)
      this._openLineworkFrameTimer = null
    }
  }

  private scheduleOpenLineworkFrame() {
    if (
      this._openLineworkFrameTimer != null ||
      !this._openLineworkFramePending
    ) {
      return
    }
    const delay = this.isConvertingEntities ? 50 : 0
    this._openLineworkFrameTimer = setTimeout(() => {
      this._openLineworkFrameTimer = null
      if (!this._openLineworkFramePending) return
      if (this.isConvertingEntities) {
        this.scheduleOpenLineworkFrame()
        return
      }
      this.frameOpenLineworkIfReady()
    }, delay)
  }

  /**
   * @inheritdoc
   * @param onComplete - Called after the initial fit finishes or is skipped.
   * @param signal - Cancels a pending fit when the open is no longer observed.
   */
  zoomToFitDrawing(
    timeout: number = 0,
    layoutBtrId?: AcDbObjectId,
    onComplete?: () => void,
    signal?: AbortSignal
  ) {
    const complete = () => {
      signal?.removeEventListener('abort', cancel)
      onComplete?.()
    }
    const cancel = () => {
      waiter.stop()
      complete()
    }
    const waiter = new AcEdConditionWaiter(
      // Include deferred glyph/group jobs so text extents land before final fit.
      () => !this.isProcessingEntities,
      () => {
        if (layoutBtrId && this._externallyFramedLayouts.delete(layoutBtrId)) {
          this.endProgressiveOpenFit()
          complete()
          return
        }
        this._progressiveOpenFit.applyFinalFit(() => this.getDrawingExtents())
        this.endProgressiveOpenFit()
        const originalBtrId = layoutBtrId ?? this.activeLayoutBtrId
        if (originalBtrId) {
          AcApZoomCmd.rememberOriginalView(this, originalBtrId)
        }
        complete()
      },
      300, // check every 300 ms
      timeout
    )
    if (signal?.aborted) {
      complete()
    } else {
      signal?.addEventListener('abort', cancel, { once: true })
      waiter.start()
    }
  }

  /**
   * @inheritdoc
   */
  zoomToFitLayer(layerName: string) {
    const activeLayout = this._scene.activeLayout
    if (activeLayout) {
      const layer = activeLayout.getLayer(layerName)
      if (layer && !layer.box.isEmpty()) {
        const box = AcTrGeometryUtil.threeBox3dToGeBox2d(layer.box)
        this.zoomTo(box)
        this._isDirty = true
        return true
      }
    }
    return false
  }

  /**
   * @inheritdoc
   */
  zoomToSmartExtents(timeout: number = 0): Promise<void> {
    return new Promise((resolve, reject) => {
      const waiter = new AcEdConditionWaiter(
        () => !this.isProcessingEntities,
        () => {
          void (async () => {
            try {
              const smart = await this.resolveSmartFitBox()
              if (smart) {
                this.zoomTo(smart)
                this._isDirty = true
                this.endProgressiveOpenFit()
                resolve()
                return
              }
              this._progressiveOpenFit.applyFinalFit(() =>
                this.getDrawingExtents()
              )
              this.endProgressiveOpenFit()
              resolve()
            } catch (error) {
              // Always clear progressive-open framing so a failed smart fit
              // cannot leave the open-fit overlay/state stuck indefinitely.
              this.endProgressiveOpenFit()
              reject(error)
            }
          })()
        },
        300,
        timeout
      )
      waiter.start()
    })
  }

  /**
   * @inheritdoc
   */
  getSmartDrawingExtents(): Promise<AcGeBox2d | undefined> {
    return this.resolveSmartFitBox()
  }

  /**
   * Resolves intelligent zoom extents from spatial-index entity boxes.
   * Reuses the layout cache until entity geometry extents are invalidated.
   * Collects and clusters cooperatively so the UI thread stays responsive.
   */
  private async resolveSmartFitBox(): Promise<AcGeBox2d | undefined> {
    const activeLayout = this._scene.activeLayout
    if (!activeLayout) return undefined
    const cached = activeLayout.cachedSmartExtents
    if (cached) {
      return cached
    }
    const generation = activeLayout.smartExtentsGeneration
    const work = new AcTrWorkSlice()
    const entries = await activeLayout.collectSpatialExtentBoxesAsync(work)
    const smart = await computeIntelligentExtentsAsync(entries, work)
    // Geometry changed while we yielded: discard this result (a newer cache
    // may already exist; otherwise the caller falls back to drawing extents).
    if (activeLayout.smartExtentsGeneration !== generation) {
      return activeLayout.cachedSmartExtents
    }
    if (smart) {
      activeLayout.cachedSmartExtents = smart
    }
    return smart
  }

  /**
   * @inheritdoc
   */
  flyTo(point: AcGePoint2dLike, scale: number) {
    this.activeLayoutView.flyTo(point, scale)
    this._isDirty = true
  }

  private async openPickedEntityEditor(e: MouseEvent) {
    const point = this.viewportToCanvas({
      x: e.clientX,
      y: e.clientY
    })
    const worldPoint = this.screenToWorld(point)
    const picked = this.pick(worldPoint, undefined, true)
    if (!picked.length) return

    const entity =
      AcApDocManager.instance.curDocument.database.tables.blockTable.getEntityById(
        picked[0].id
      )
    if (!entity) return

    const attributedBlock = this.resolveAttributedBlockReference(entity)
    if (attributedBlock) {
      e.preventDefault()
      this.selectionSet.clear()
      this.selectionSet.add(attributedBlock.objectId)
      AcApDocManager.instance.sendStringToExecute('attedit')
      return
    }

    if (entity instanceof AcDbMText) {
      e.preventDefault()
      await this.editMTextEntity(entity)
      return
    }

    if (entity instanceof AcDbText) {
      e.preventDefault()
      await this.editTextEntity(entity)
    }
  }

  /**
   * Resolves an attributed INSERT from a picked block reference or attribute.
   */
  private resolveAttributedBlockReference(
    entity: AcDbEntity
  ): AcDbBlockReference | undefined {
    if (entity instanceof AcDbBlockReference) {
      if (entity.attributeIterator().count > 0) return entity
      return undefined
    }

    if (
      entity instanceof AcDbAttribute ||
      entity.type === 'Attrib' ||
      entity.type === 'Attribute'
    ) {
      const owner =
        AcApDocManager.instance.curDocument.database.tables.blockTable.getEntityById(
          entity.ownerId
        )
      if (
        owner instanceof AcDbBlockReference &&
        owner.attributeIterator().count > 0
      ) {
        return owner
      }
    }

    return undefined
  }

  private async editMTextEntity(mtext: AcDbMText) {
    const db = mtext.database

    // Hide the in-scene MTEXT while the inline editor renders its own copy;
    // otherwise both draw at once when the user double-clicks to edit.
    this.setEntitySceneVisible(mtext.objectId, false)
    this._isDirty = true

    // Prefer the same presentation AcDbMText.subWorldDraw uses (annotative
    // scale may override height/width/insertion/attachment). Not on the
    // published .d.ts surface, so call through an unknown cast.
    type MTextPresentation = {
      height: number
      width: number
      position: { x: number; y: number; z?: number }
      direction: { x: number; y: number; z: number }
      attachmentPoint: AcDbMText['attachmentPoint']
    }
    const resolvePresentation = (
      mtext as unknown as {
        resolveAnnotativePresentation?: () => MTextPresentation
      }
    ).resolveAnnotativePresentation
    const presentation =
      typeof resolvePresentation === 'function'
        ? resolvePresentation.call(mtext)
        : null
    const rawLocation = presentation?.position ?? mtext.location
    const location = {
      x: rawLocation.x,
      y: rawLocation.y,
      z: rawLocation.z ?? 0
    }
    const direction = presentation?.direction ?? mtext.direction
    const attachmentPoint =
      presentation?.attachmentPoint ?? mtext.attachmentPoint
    const editorWidth =
      presentation &&
      Number.isFinite(presentation.width) &&
      presentation.width > 0
        ? presentation.width
        : this.resolveMTextEditorWidth(mtext)
    const textHeight =
      presentation &&
      Number.isFinite(presentation.height) &&
      presentation.height > 0
        ? presentation.height
        : this.resolveMTextEditorTextHeight(mtext)

    const editor = new AcEdMTextEditor()
    let applied = false
    try {
      const result = await editor.open({
        view: this,
        location,
        width: editorWidth,
        textHeight,
        initialText: mtext.contents,
        initialAttachmentPoint: attachmentPoint,
        initialDrawingDirection: mtext.drawingDirection,
        rotation: mtext.rotation,
        directionVector: {
          x: direction.x,
          y: direction.y,
          z: direction.z
        },
        // Match the entity's DXF style (group 7), not the drawing's current TEXTSTYLE.
        textStyleName: mtext.styleName,
        // Keep DXF group 44 so vertical layout matches the drawing (do not
        // rewrite to the ribbon default before the editor opens).
        initialLineSpaceFactor: mtext.lineSpacingFactor,
        toolbarFontFamilies: await this.getMTextToolbarFontFamilies()
      })
      if (!result) return

      acapRunDatabaseEdit(db, 'Edit MText', () => {
        const opened = db.openEntityForWrite(mtext)
        if (!(opened instanceof AcDbMText)) return
        opened.location = result.location
        opened.contents = result.contents
        opened.width = result.width
        opened.height = result.height
        opened.lineSpacingFactor = result.lineSpacingFactor
        opened.attachmentPoint = result.attachmentPoint
      })
      applied = true
    } finally {
      // Successful DB edits rebuild the drawable via update listeners; cancel
      // paths must restore visibility and refresh the original mesh.
      this.setEntitySceneVisible(mtext.objectId, true)
      if (!applied) {
        this.updateEntity(mtext)
      }
      this._isDirty = true
    }
  }

  /**
   * Opens the shared inline editor for a single-line TEXT entity.
   *
   * Uses the MTEXT input box so the contextual Text Editor ribbon appears the
   * same way as double-click MTEXT editing. Formatting codes are written back
   * as the TEXT string content.
   */
  private async editTextEntity(text: AcDbText) {
    const db = text.database
    this.setEntitySceneVisible(text.objectId, false)
    this._isDirty = true

    const height = Number(text.height)
    const textHeight =
      Number.isFinite(height) && height > 0 ? height : this.pixelsToWorldY(24)
    const content = text.textString ?? ''
    const width = Math.max(
      textHeight * Math.max(content.length, 1) * 0.6,
      textHeight
    )
    const rotation = Number(text.rotation)

    const editor = new AcEdMTextEditor()
    let applied = false
    try {
      const result = await editor.open({
        view: this,
        location: text.position,
        width,
        textHeight,
        initialText: content,
        // Single-line TEXT inserts on the baseline by default.
        initialAttachmentPoint: AcGiMTextAttachmentPoint.BaselineLeft,
        ...(Number.isFinite(rotation) ? { rotation } : {}),
        toolbarFontFamilies: await this.getMTextToolbarFontFamilies()
      })
      if (!result) return

      acapRunDatabaseEdit(db, 'Edit Text', () => {
        const opened = db.openEntityForWrite(text)
        if (!(opened instanceof AcDbText)) return
        opened.position = new AcGePoint3d(result.location)
        opened.textString = result.contents
        if (Number.isFinite(result.height) && result.height > 0) {
          opened.height = result.height
        }
      })
      applied = true
    } finally {
      this.setEntitySceneVisible(text.objectId, true)
      if (!applied) {
        this.updateEntity(text)
      }
      this._isDirty = true
    }
  }

  private resolveMTextEditorWidth(mtext: AcDbMText) {
    const width = Number(mtext.width)
    // DXF group 41 <= 0 means no defined wrap column (AutoCAD / mtext-renderer).
    // Pass 0 through so the input box can match renderer no-wrap layout instead
    // of clamping to a tiny positive width that forces mid-string wrapping.
    if (Number.isFinite(width) && width > 0) return width
    return 0
  }

  private resolveMTextEditorTextHeight(mtext: AcDbMText) {
    const textHeight = Number(mtext.height)
    if (Number.isFinite(textHeight) && textHeight > 0) return textHeight
    return this.pixelsToWorldY(24)
  }

  private pixelsToWorldY(pixels: number) {
    const p0 = this.screenToWorld({ x: 0, y: 0 })
    const p1 = this.screenToWorld({ x: 0, y: pixels })
    return Math.max(Math.abs(p1.y - p0.y), 1e-4)
  }

  private async getMTextToolbarFontFamilies() {
    const availableFonts =
      (await AcApDocManager.instance.getAvaiableFonts()) ?? []
    return Array.from(
      new Set(
        availableFonts
          .flatMap(fontInfo => fontInfo.name)
          .map(fontName => fontName.trim())
          .filter(fontName => fontName.length > 0)
      )
    )
  }

  /**
   * @inheritdoc
   *
   * In **paper space** layouts the selection pipeline supports
   * "drill-through": clicks inside a viewport rectangle resolve against
   * the model-space entities that are visually rendered through that
   * viewport, rather than picking the viewport's border. Clicks **near**
   * the border still pick the `AcDbViewport` entity itself so the user
   * can grip, move, lock or delete the viewport.
   *
   * This mirrors AutoCAD **web** behaviour (single-click selection of
   * model content through the viewport). The desktop ARX behaviour
   * (explicit MSPACE/PSPACE modes, CVPORT system variable, double-click
   * to enter mspace) is a separate, larger feature — tracked in
   * `.claude/plans/next_14_viewports_full.md` PR-γ Option A. We
   * intentionally do **not** implement it here.
   *
   * The border vs interior decision uses a tolerance derived from
   * `selectionBoxSize` (the same pixel-sized hit radius used elsewhere
   * in pick) converted to paper-space WCS via `pointToBox`. This keeps
   * the gesture consistent with how other entity edges behave — you
   * don't have to land pixel-perfect on the viewport line to grab it.
   */
  pick(point?: AcGePoint2dLike, hitRadius?: number, pickOneOnly?: boolean) {
    if (point == null) point = this.curPos
    if (this.is3dModelView()) {
      const layoutView = this.activeLayoutView
      const screenPoint = layoutView.worldToScreen(
        new THREE.Vector3(point.x, point.y, layoutView.orbitTarget.z)
      )
      return this.pickFromScreen(screenPoint, hitRadius, pickOneOnly)
    }
    const results: AcEdSpatialQueryResultItemEx[] = []
    const activeLayout = this._scene.activeLayout
    if (!activeLayout) return results

    const activeLayoutView = this.activeLayoutView
    if (!activeLayoutView) return results
    const effectiveHitRadius = hitRadius ?? this.selectionBoxSize
    const paperBox = activeLayoutView.pointToBox(point, effectiveHitRadius)
    const threshold = Math.max(
      paperBox.size.width / 2,
      paperBox.size.height / 2
    )

    // Identify drill-through viewports (paper space only): viewports whose
    // paper rectangle contains the click AND whose border is NOT within
    // tolerance of the click. The border tolerance is the average of the
    // hit-box width/height — a robust, scale-aware proxy for "user is
    // trying to grab the frame, not click inside".
    const isPaperSpace =
      activeLayoutView.layoutBtrId !== this._scene.modelSpaceBtrId
    const borderTolerance = (paperBox.size.width + paperBox.size.height) / 2
    const drillThroughViewports: AcTrViewportView[] = []
    const drillThroughViewportIds = new Set<AcDbObjectId>()
    if (isPaperSpace) {
      for (const vpView of activeLayoutView.viewportViews) {
        if (
          vpView.containsPaperPoint(point) &&
          !vpView.isNearPaperBorder(point, borderTolerance)
        ) {
          drillThroughViewports.push(vpView)
          drillThroughViewportIds.add(vpView.viewport.id)
        }
      }
    }

    // 1) Resolve hits in the active layout. Skip the `AcDbViewport`
    //    entity for any viewport we're drilling through — otherwise the
    //    rectangle's bounding box always wins (it covers the whole click
    //    region) and selection feels "stuck on the frame".
    const firstQueryResults = this._scene.search(paperBox)
    const raycaster = activeLayoutView.resetRaycaster(point, threshold)
    const mtextRenderer = AcTrMTextRenderer.getInstance()
    const seenPickIds = new Set<string>()
    firstQueryResults.forEach(item => {
      if (drillThroughViewportIds.has(item.id)) return
      const meshGlyphHit = mtextRenderer.intersectMeshGlyphObjectId(
        item.id,
        raycaster
      )
      // Hierarchical hits with empty children are normally filtered (stale
      // coarse root). Mesh-glyph InstancedMeshes are not in child boxes, so
      // allow the root through when the glyph batch itself is hit.
      if (!isEffectiveSpatialQueryHit(item) && !meshGlyphHit) return
      if (activeLayout.isIntersectWith(item.id, raycaster) || meshGlyphHit) {
        results.push(item)
        seenPickIds.add(item.id)
      }
    })

    // Mesh-glyph text may sit outside the INSERT spatial child union (placements
    // stolen before child boxes were refreshed). Query the batch pick boxes
    // directly so clicks on that text still select the entity.
    const meshGlyphIds = mtextRenderer.queryMeshGlyphObjectIdsIntersectingBox({
      minX: paperBox.min.x,
      minY: paperBox.min.y,
      maxX: paperBox.max.x,
      maxY: paperBox.max.y
    })
    for (const objectId of meshGlyphIds) {
      if (seenPickIds.has(objectId) || drillThroughViewportIds.has(objectId)) {
        continue
      }
      if (!mtextRenderer.intersectMeshGlyphObjectId(objectId, raycaster)) {
        continue
      }
      const pickBox = mtextRenderer.getMeshGlyphWorldPickBoxes().get(objectId)
      results.push({
        id: objectId,
        minX: pickBox?.min.x ?? paperBox.min.x,
        minY: pickBox?.min.y ?? paperBox.min.y,
        maxX: pickBox?.max.x ?? paperBox.max.x,
        maxY: pickBox?.max.y ?? paperBox.max.y
      })
      seenPickIds.add(objectId)
    }

    // 2) For each drill-through viewport, resolve hits against the
    //    model-space layout using the viewport's own camera/raycaster.
    if (drillThroughViewports.length > 0) {
      this.pickThroughViewports(point, paperBox, drillThroughViewports, results)
    }

    const sortedResults = sortPickResults(results, point)
    return pickOneOnly ? sortedResults.slice(0, 1) : sortedResults
  }

  private is3dModelView(): boolean {
    const layoutView = this.activeLayoutView
    return (
      layoutView != null &&
      !layoutView.isPlanView() &&
      layoutView.layoutBtrId === this._scene.modelSpaceBtrId
    )
  }

  /**
   * Picks model-space geometry with a camera ray instead of flattening the
   * cursor onto the XY spatial index used by plan-view selection.
   */
  pickFromScreen(
    screenPoint: AcGePoint2dLike,
    hitRadius?: number,
    pickOneOnly?: boolean
  ): AcEdSpatialQueryResultItemEx[] {
    if (!this.is3dModelView()) {
      return this.pick(this.screenToWorld(screenPoint), hitRadius, pickOneOnly)
    }
    const layoutView = this.activeLayoutView
    const layout = this._scene.activeLayout
    if (!layoutView || !layout) return []

    const radius = hitRadius ?? this.selectionBoxSize
    const raycaster = layoutView.resetRaycasterFromScreen(screenPoint, radius)
    const hits: Array<{
      result: AcEdSpatialQueryResultItemEx
      distance: number
    }> = []
    const hitPoint = new THREE.Vector3()
    const pickBounds = new THREE.Box3()
    const threshold = Math.max(
      raycaster.params.Line.threshold ?? 0,
      raycaster.params.Points.threshold ?? 0,
      0
    )
    layout.forEachVisibleEntityBox3d((id, bounds) => {
      if (bounds.isEmpty()) return
      // Lines and points may be hit near, rather than inside, their bounds.
      pickBounds.copy(bounds).expandByScalar(threshold)
      if (!raycaster.ray.intersectBox(pickBounds, hitPoint)) return
      const distance = raycaster.ray.origin.distanceTo(hitPoint)
      if (!layout.isIntersectWith(id, raycaster)) return
      hits.push({
        result: {
          id,
          minX: bounds.min.x,
          minY: bounds.min.y,
          maxX: bounds.max.x,
          maxY: bounds.max.y
        },
        distance
      })
    })
    hits.sort((a, b) => a.distance - b.distance)
    const results = hits.map(hit => hit.result)
    return pickOneOnly ? results.slice(0, 1) : results
  }

  private selectByProjected3dBox(
    start: AcGePoint2dLike,
    end: AcGePoint2dLike,
    mode: AcEdSelectionMode,
    action: AcEdSelectionAction
  ) {
    const layout = this._scene.activeLayout
    const layoutView = this.activeLayoutView
    if (!layout || !layoutView) return

    const selection = new AcGeBox2d().expandByPoint(start).expandByPoint(end)
    const selected: AcDbObjectId[] = []
    const corners = Array.from({ length: 8 }, () => new THREE.Vector3())
    const ndc = new THREE.Vector3()
    const camera = layoutView.internalCamera
    camera.updateMatrixWorld(true)
    layout.forEachVisibleEntityBox3d((id, bounds) => {
      if (bounds.isEmpty()) return
      const { min, max } = bounds
      corners[0]!.set(min.x, min.y, min.z)
      corners[1]!.set(max.x, min.y, min.z)
      corners[2]!.set(min.x, max.y, min.z)
      corners[3]!.set(max.x, max.y, min.z)
      corners[4]!.set(min.x, min.y, max.z)
      corners[5]!.set(max.x, min.y, max.z)
      corners[6]!.set(min.x, max.y, max.z)
      corners[7]!.set(max.x, max.y, max.z)

      const projected = new AcGeBox2d()
      let minDepth = Infinity
      let maxDepth = -Infinity
      for (const corner of corners) {
        ndc.copy(corner).project(camera)
        minDepth = Math.min(minDepth, ndc.z)
        maxDepth = Math.max(maxDepth, ndc.z)
        projected.expandByPoint({
          x: ((ndc.x + 1) / 2) * layoutView.width,
          y: ((-ndc.y + 1) / 2) * layoutView.height
        })
      }
      if (minDepth > 1 || maxDepth < -1) return
      const matches =
        mode === 'window'
          ? selection.containsBox(projected)
          : selection.intersectsBox(projected)
      if (matches) selected.push(id)
    })
    this.applySelection(selected, action)
  }

  /**
   * @inheritdoc
   */
  getViewportCoordinateMapper(
    viewportId: AcDbObjectId
  ): AcEdViewportCoordinateMapper | undefined {
    let vpView: AcTrViewportView | undefined
    for (const candidate of this.activeLayoutView?.viewportViews ?? []) {
      if (candidate.viewport.id === viewportId) {
        vpView = candidate
        break
      }
    }
    if (!vpView) return undefined
    return {
      paperToModel: point => vpView.paperPointToModel(point),
      modelToPaper: point => vpView.modelPointToPaper(point),
      containsPaperPoint: point => vpView.containsPaperPoint(point)
    }
  }

  /**
   * @inheritdoc
   *
   * Resolves a user viewport that shows the model-space entity so grips can
   * be positioned in paper WCS (and drag deltas mapped back to model WCS).
   */
  override findViewportMapperForModelEntity(
    entityId: AcDbObjectId
  ):
    | { viewportId: AcDbObjectId; mapper: AcEdViewportCoordinateMapper }
    | undefined {
    const activeLayoutView = this.activeLayoutView
    if (!activeLayoutView) return undefined
    if (activeLayoutView.layoutBtrId === this._scene.modelSpaceBtrId) {
      return undefined
    }

    const database = AcApDocManager.tryGetInstance()?.curDocument?.database
    const entity = database?.tables.blockTable.getEntityById(entityId)
    if (!entity || entity.ownerId !== this._scene.modelSpaceBtrId) {
      return undefined
    }

    const candidates: AcEdGripViewportCandidate[] = []
    for (const vpView of activeLayoutView.viewportViews) {
      const viewBox = vpView.viewport.viewBox
      candidates.push({
        viewportId: vpView.viewport.id,
        viewBox: {
          min: { x: viewBox.min.x, y: viewBox.min.y },
          max: { x: viewBox.max.x, y: viewBox.max.y }
        }
      })
    }
    if (candidates.length === 0) return undefined

    const extents = entity.geometricExtents
    const viewportId = acedPickViewportForModelExtents(
      extents
        ? {
            min: { x: extents.min.x, y: extents.min.y },
            max: { x: extents.max.x, y: extents.max.y }
          }
        : undefined,
      candidates,
      this.getModelEntityViewportHint(entityId)
    )
    if (viewportId == null) return undefined

    const mapper = this.getViewportCoordinateMapper(viewportId)
    if (!mapper) return undefined
    return { viewportId, mapper }
  }

  /**
   * Resolves hits against the model-space layout for each viewport the
   * click drills through. Appends the matches into `results` (caller
   * sorts/dedups). Kept private and separate from `pick` so the main
   * pick path stays a single straight read.
   *
   * Each viewport gets its own raycaster shot (using the viewport view's
   * own camera, which is zoomed to `viewport.viewBox` in model WCS), so
   * a click that lands in overlapping viewports correctly resolves
   * against each viewport's particular model framing.
   *
   * `pickThroughViewports` does NOT consult the active (paper) layout's
   * spatial index — that work is already done by the caller. It only
   * adds model-space results that would otherwise be invisible to the
   * paper-space pick.
   */
  private pickThroughViewports(
    paperPoint: AcGePoint2dLike,
    paperBox: AcGeBox2d,
    viewports: AcTrViewportView[],
    results: AcEdSpatialQueryResultItemEx[]
  ) {
    const modelLayout = this._scene.modelSpaceLayout
    if (!modelLayout) return

    // Half-extent of the paper-space hit box (== "radius" in paper WCS).
    // Multiplied per viewport by its paper→model scale, this becomes a
    // model-WCS radius that the per-viewport raycaster threshold and the
    // spatial-index probe both use. This keeps the hit area visually
    // consistent across viewports at different zoom levels.
    const paperHalfRadius = (paperBox.size.width + paperBox.size.height) / 4
    const database = AcApDocManager.tryGetInstance()?.curDocument?.database

    for (const vpView of viewports) {
      const modelPt = vpView.paperPointToModel(paperPoint)
      const modelRadius = paperHalfRadius * vpView.paperToModelScale
      if (modelRadius <= 0) continue

      const modelBox = new AcGeBox2d().setFromPoints([
        new AcGePoint2d(modelPt.x - modelRadius, modelPt.y - modelRadius),
        new AcGePoint2d(modelPt.x + modelRadius, modelPt.y + modelRadius)
      ])

      const vpRaycaster = vpView.resetRaycaster(modelPt, modelRadius)
      const frozenLayers = vpView.viewport.frozenLayers
      const modelHits = modelLayout.search(modelBox)
      modelHits.forEach(item => {
        if (!isEffectiveSpatialQueryHit(item)) return
        // VPLAYER-frozen layers are not drawn through this viewport; mirror
        // the box-selection drill-through filter so clicks agree with drags.
        if (frozenLayers?.length) {
          const layerName = database?.tables.blockTable.getEntityById(item.id)
            ?.layer
          if (layerName != null && frozenLayers.includes(layerName)) return
        }
        if (modelLayout.isIntersectWith(item.id, vpRaycaster)) {
          results.push({ ...item, viewportId: vpView.viewport.id })
        }
      })
    }
  }

  /**
   * @inheritdoc
   */
  search(box: AcGeBox2d | AcGeBox3d, options?: AcTrSpatialSearchOptions) {
    return this._scene.search(box, options)
  }

  /**
   * @inheritdoc
   */
  select(point?: AcGePoint2dLike) {
    const idsAdded: Array<AcDbObjectId> = []
    const results = this.pick(point)
    results.forEach(item => {
      idsAdded.push(item.id)
      // Remember which viewport the click drilled through so grips map
      // through the same viewport when several overlap the entity.
      this.rememberModelEntityViewportHint(item.id, item.viewportId)
    })
    const selectable = this.selectableIds(idsAdded, 'add')
    if (selectable.length > 0) this.selectionSet.add(selectable)
  }

  /**
   * @inheritdoc
   */
  selectByBox(box: AcGeBox2d) {
    this.selectByBoxWithMode(box, 'crossing', 'add')
  }

  /**
   * Collects model-space entities selected through the active layout's paper
   * viewports.
   *
   * Box selection used to query only the active layout's spatial index, so
   * model-space content rendered inside a viewport could be clicked (pick
   * drills through) but never box-selected — reported for LEADER entities in
   * `布局1`. Each viewport's visible slice of the pick rectangle is mapped to
   * model WCS, queried, and mapped back so window / crossing keeps its exact
   * AutoCAD meaning.
   */
  protected override collectViewportDrillThroughSelectionIds(
    box: AcGeBox2d,
    mode: AcEdSelectionMode
  ): AcDbObjectId[] {
    const activeLayoutView = this.activeLayoutView
    const modelLayout = this._scene.modelSpaceLayout
    if (!activeLayoutView || !modelLayout) return []
    if (activeLayoutView.layoutBtrId === this._scene.modelSpaceBtrId) return []

    const viewports: AcEdViewportBoxProjection[] = []
    for (const vpView of activeLayoutView.viewportViews) {
      viewports.push({
        viewportId: vpView.viewport.id,
        paperBox: vpView.viewport.box,
        frozenLayers: vpView.viewport.frozenLayers,
        paperPointToModel: point => vpView.paperPointToModel(point),
        modelPointToPaper: point => vpView.modelPointToPaper(point)
      })
    }
    if (viewports.length === 0) return []

    const database = AcApDocManager.tryGetInstance()?.curDocument?.database
    return acedCollectViewportBoxSelectionIds({
      selectionBox: box,
      mode,
      viewports,
      searchModel: (modelBox, selectionMode) =>
        modelLayout.search(modelBox, { selectionMode }),
      entityOf: id =>
        database?.tables.blockTable.getEntityById(id) ?? undefined,
      // Mirror click-pick hints so grips map through the same viewport when
      // several overlap the entity after a window/crossing select.
      onHit: (entityId, viewport) => {
        this.rememberModelEntityViewportHint(entityId, viewport.viewportId)
      }
    })
  }

  /**
   * Drops crossing spatial hits whose curve geometry misses the pick box.
   *
   * Large closed polylines (site boundaries, frames) have AABBs that cover
   * huge empty interiors. Without this refine, crossing a small INSERT inside
   * that interior also selects those polylines and can stall highlight work.
   */
  protected override refineCrossingSelectionHits(
    box: AcGeBox2d,
    results: AcEdSpatialQueryResultItemEx[]
  ): AcDbObjectId[] {
    const database = AcApDocManager.instance.curDocument?.database
    if (!database) {
      return results.map(item => item.id)
    }

    const ids: AcDbObjectId[] = []
    for (const item of results) {
      if (!acedNeedsCrossingGeometryRefine(item)) {
        // INSERT: the child index only filtered sub-entities by AABB. Like
        // AutoCAD, require the box to touch a sub-entity's real geometry so
        // a crossing box in the empty interior of a frame block misses it.
        const blockRef = database.tables.blockTable.getEntityById(item.id)
        if (
          !(blockRef instanceof AcDbBlockReference) ||
          !item.children ||
          acedBlockReferenceIntersectsSelectionBox(blockRef, item.children, box)
        ) {
          ids.push(item.id)
        }
        continue
      }

      const entityBox = new AcGeBox2d(
        { x: item.minX, y: item.minY },
        { x: item.maxX, y: item.maxY }
      )
      if (box.containsBox(entityBox)) {
        ids.push(item.id)
        continue
      }

      const entity = database.tables.blockTable.getEntityById(item.id)
      if (!entity || acedEntityIntersectsSelectionBox(entity, box)) {
        ids.push(item.id)
      }
    }
    return ids
  }

  /**
   * @inheritdoc
   */
  addLayer(layer: AcDbLayerTableRecord) {
    this._scene.addLayer(this.toLayerInfo(layer))
    this._layerAppearance.syncFromLiveRecord(layer)
    this._isDirty = true
  }

  /**
   * @inheritdoc
   */
  updateLayer(
    layer: AcDbLayerTableRecord,
    changes: Partial<AcDbLayerTableRecordAttrs>
  ) {
    const { touchedObjectIds } = this._scene.updateLayer(
      this.toLayerInfo(layer)
    )

    if (this._layerAppearance.layerStyleMayHaveChanged(changes)) {
      this._layerAppearance.syncFromLiveRecord(layer)
    }

    if (this._entityDisplay.layerVisibilityMayHaveChanged(changes)) {
      const layerInfo = this.toLayerInfo(layer)
      // Normal entities convert when the layer is on and thawed. INSERTs also
      // convert when thawed while still off (Off must not skip multi-layer
      // block contents).
      if (AcTrLayer.isLayerVisible(layerInfo) || !layerInfo.isFrozen) {
        void this.convertMissingEntitiesOnLayer(layer.name)
      }
    }

    // Thawing an INSERT layer may restore cross-layer fragments that were
    // session-hidden; reapply that state.
    for (const objectId of touchedObjectIds) {
      this.applySessionHiddenObjectState(objectId)
    }

    this._isDirty = true
  }

  /**
   * Add the specified transient entity or entities into this view.
   *
   * Transients are jig previews of drawing entities (PASTECLIP, MOVE, grip
   * edits, ...), so they follow the drawing's lineweight display (LWDISPLAY)
   * like the entities they preview. Markups and measurements draw through
   * {@link htmlTransientManager} instead.
   *
   * @param entity Input one or multiple transient entities
   */
  addTransientEntity(entity: AcDbEntity | AcDbEntity[]) {
    const entities = Array.isArray(entity) ? entity : [entity]
    const epoch = this._convertEpoch
    // Force merge-mode glyphs on the transient tree (see AcTrMText). Keep the
    // context flag raised for the whole sync convert so nested MTEXT never
    // enqueue world InstancedMesh placements that flush after the command.
    const renderContext = this._renderer.context
    this._transientSkipMeshGlyphDepth++
    renderContext.skipMeshGlyphInstancing = true
    const releaseSkipMeshGlyph = () => {
      this._transientSkipMeshGlyphDepth = Math.max(
        0,
        this._transientSkipMeshGlyphDepth - 1
      )
      if (this._transientSkipMeshGlyphDepth === 0) {
        renderContext.skipMeshGlyphInstancing = false
      }
    }
    try {
      for (let i = 0; i < entities.length; ++i) {
        const entity = entities[i]
        const objectId = String(entity.objectId ?? '')
        const generation = objectId
          ? (this._transientDrawGeneration.get(objectId) ?? 0) + 1
          : 0
        if (objectId) {
          this._transientDrawGeneration.set(objectId, generation)
          // Drop live InstancedMesh slots and any not-yet-flushed placements
          // left by a previous jig frame under the same id.
          AcTrMTextRenderer.getInstance().removeMeshGlyphInstances(objectId)
        }
        const threeEntity: AcTrEntity | null = this.drawEntity(entity, true)
        if (threeEntity) {
          threeEntity.objectId = entity.objectId
          // Grip/jig clones reuse the live entity objectId. Keep mesh glyphs on
          // the transient tree (merge) so preview cannot enqueue duplicate
          // world InstancedMesh instances that outlive the transient.
          threeEntity.userData.skipMeshGlyphInstancing = true
          // Sync draw: asyncDraw + generation discard left previews blank while
          // the mouse moved, then flushed every enqueued sample when the
          // command ended. Jig blocks are small enough to bake synchronously.
          try {
            threeEntity.syncDraw()
          } catch (error) {
            log.error('[AcTrView2d] Transient entity geometry failed:', error)
            threeEntity.dispose()
            continue
          }
          if (epoch !== this._convertEpoch) {
            threeEntity.dispose()
            continue
          }
          if (
            objectId &&
            this._transientDrawGeneration.get(objectId) !== generation
          ) {
            threeEntity.dispose()
            continue
          }
          this._scene.addTransientEntity(threeEntity)
          this._isDirty = true
        }
      }
    } finally {
      releaseSkipMeshGlyph()
    }
  }

  /**
   * Remove the specified transient entity from this view
   * @param objectId Input the object id of the transient entity to remove
   */
  removeTransientEntity(objectId: AcDbObjectId) {
    const id = String(objectId ?? '')
    if (id) {
      this._transientDrawGeneration.set(
        id,
        (this._transientDrawGeneration.get(id) ?? 0) + 1
      )
    }
    this._scene.removeTransientEntity(objectId)
    this._isDirty = true
  }

  /**
   * Show or hide a published CAD transient entity (e.g. when its measurement
   * group is hidden by a layout switch).
   */
  setTransientEntityVisible(objectId: AcDbObjectId, visible: boolean): void {
    if (this._scene.setTransientEntityVisible(objectId, visible)) {
      this._isDirty = true
    }
  }

  /**
   * @inheritdoc
   */
  canCreateEntityPreview(entityIds: AcDbObjectId[]): boolean {
    return this._scene.canCreatePreview(entityIds)
  }

  /**
   * @inheritdoc
   */
  createEntityPreview(entityIds: AcDbObjectId[]): string | null {
    const handleId = this._scene.createPreview(entityIds)
    if (handleId) {
      this._isDirty = true
    }
    return handleId
  }

  /**
   * @inheritdoc
   */
  updateEntityPreview(handleId: string, matrix: AcGeMatrix3d): void {
    if (
      this._scene.updatePreview(handleId, AcTrMatrixUtil.createMatrix4(matrix))
    ) {
      this._isDirty = true
    }
  }

  /**
   * @inheritdoc
   */
  removeEntityPreview(handleId: string): void {
    if (this._scene.removePreview(handleId)) {
      this._isDirty = true
    }
  }

  /**
   * @inheritdoc
   */
  updateTransientPreviewTransforms(
    transforms: ReadonlyArray<{
      objectId: AcDbObjectId
      matrix: AcGeMatrix3d
    }>
  ): void {
    const updated = this._scene.updateTransientPreviewTransforms(
      transforms.map(entry => ({
        objectId: entry.objectId,
        matrix: AcTrMatrixUtil.createMatrix4(entry.matrix)
      }))
    )
    if (updated.webgl) this._isDirty = true
    if (updated.html) this._htmlDirty = true
  }

  /**
   * @inheritdoc
   */
  addEntity(entity: AcDbEntity | AcDbEntity[]) {
    const entities = Array.isArray(entity) ? entity : [entity]
    // Undo/Redo re-appends erased ids; release the ghost-geometry guard so the
    // reconverted drawable is committed instead of being dropped. Releasing it
    // also bumps the revision: a convert task that was already in flight when
    // the ERASE landed must stay stale, otherwise ERASE → Undo would let the
    // pre-erase task commit into the restored id (same id, different life).
    for (let i = 0; i < entities.length; i++) {
      const objectId = entities[i]?.objectId
      if (!objectId) continue
      const id = String(objectId)
      if (this._erasedConvertObjectIds.delete(id)) {
        this._entityConvertGeneration.set(
          id,
          (this._entityConvertGeneration.get(id) ?? 0) + 1
        )
      }
    }
    // An undo/redo step notifies `entityModified` for every entity its record
    // touched and then notifies `entityAppended` for the same ids, because an
    // ERASE record keeps one before-snapshot per entity. The modified fan-out
    // is coalesced into a deferred wave, so it is still pending here; leaving
    // it in makes `applyEntityUpdates` wait for this append drain, remove the
    // drawables it just committed and rebuild them. Dropping those ids turns
    // "convert, remove, convert again" into one conversion: a 50k undo handed
    // 100 000 entities to `batchConvert` for a 50 000-entity selection and ran
    // 20 000 glyph geometry jobs for 10 000 glyph entities.
    let dropped = 0
    const appendedIds: string[] = []
    for (let i = 0; i < entities.length; i++) {
      const objectId = entities[i]?.objectId
      if (objectId) appendedIds.push(String(objectId))
    }
    if (
      appendedIds.length > 0 &&
      this._latencyExperiment.discardRedundantModifyWave
    ) {
      dropped = this._entityUpdateQueue.discard(appendedIds)
    }
    // The dropped wave also re-applied selection highlight after its
    // reconversion. Nothing else does that for these ids, so it is restored
    // once this append drain has committed the drawables.
    const reappliedSelection: AcDbObjectId[] = []
    if (dropped > 0 && this.selectionSet.ids.length > 0) {
      for (let i = 0; i < entities.length; i++) {
        const objectId = entities[i]?.objectId
        if (objectId && this.selectionSet.has(objectId)) {
          reappliedSelection.push(objectId)
        }
      }
    }
    // Mark each owner layout as loaded as soon as the open-time ENTITY stream
    // enqueues work. Progressive convert may not have committed scene entities
    // yet (`entityCount` still 0); without this, `loadLayoutEntitiesIfNeeded`
    // (from `onAfterOpenDocument` → `setActiveLayout`) re-iterates the BTR,
    // double-increments `_numOfEntitiesToProcess`, and keeps
    // "Rendering drawing ..." up long after linework should have finished —
    // so progressive rendering cannot release pan/zoom on time.
    for (let i = 0; i < entities.length; i++) {
      const ownerId = entities[i]?.ownerId
      if (!ownerId) continue
      let layout = this._scene.layouts.get(ownerId)
      if (!layout) {
        this._scene.addEmptyLayout(ownerId)
        layout = this._scene.layouts.get(ownerId)
      }
      if (layout && !layout.isLoaded) {
        layout.isLoaded = true
      }
    }
    this._numOfEntitiesToProcess += entities.length
    // Always serialize convert through one drain loop. Non-progressive opens
    // used to `void batchConvert(chunk)` per ENTITY flush chunk, which ran
    // many converts in parallel and OOM'd dense drawings (e.g. cathedral.dwg)
    // during "Rendering drawing ...". Progressive mid-open paints stay gated
    // by `_progressiveRendering` inside batchConvert / markProgressiveDirty.
    this.enqueueConvert(entities)
    void this.drainConvertQueue()
    if (reappliedSelection.length > 0) {
      const restoreHighlight = () => {
        this.highlight(reappliedSelection)
        this._gripManager.refresh()
        this._isDirty = true
      }
      const drain = this._convertDrainPromise
      if (drain) {
        void drain.then(restoreHighlight, restoreHighlight)
      } else {
        restoreHighlight()
      }
    }
  }

  /**
   * @inheritdoc
   */
  removeEntity(entity: AcDbEntity | AcDbEntity[]) {
    const entities = Array.isArray(entity) ? entity : [entity]
    if (entities.length === 0) return

    const objectIds: AcDbObjectId[] = []
    const seen = new Set<string>()
    for (let i = 0; i < entities.length; i++) {
      const objectId = entities[i]?.objectId
      if (!objectId) continue
      const id = String(objectId)
      if (seen.has(id)) continue
      seen.add(id)
      objectIds.push(objectId)
      // ERASE may arrive while this id is still queued or converting. Cancel the
      // claim and bump the generation now ({@link releaseConvertClaim}), and keep
      // the id in the erased set: a later convert pass would otherwise re-claim it
      // with a fresh generation and append ghost geometry for a deleted database
      // object. This is the only place the tombstone is set, so a queued id that
      // was never claimed is covered by the same guard as one mid-convert.
      this._erasedConvertObjectIds.add(id)
      this.releaseConvertClaim(objectId)
    }

    if (objectIds.length > 0) {
      // One pass over layouts/layers/batches: each affected batched container
      // is compacted exactly once regardless of the selection size.
      this._scene.removeEntities(objectIds)
    }
    this._isDirty = true
  }

  /**
   * Drops convert bookkeeping for an object id that left the scene.
   *
   * {@link batchConvert} claims an id before committing geometry and never
   * releases it while the entity stays in the scene. An undo erases the entity
   * from the database and calls {@link removeEntity}, but the stale claim made
   * the follow-up redo pass hit the "already scheduled" skip in
   * {@link batchConvert}, so the redone entity never reappeared. The generation
   * bump also prevents an in-flight convert or deferred glyph commit for the
   * same id from re-adding geometry after the erase.
   *
   * @param objectId - Object id leaving the scene
   */
  private releaseConvertClaim(objectId: AcDbObjectId) {
    const id = String(objectId ?? '')
    if (!id) return
    this._claimedConvertObjectIds.delete(id)
    this._entityConvertGeneration.set(
      id,
      (this._entityConvertGeneration.get(id) ?? 0) + 1
    )
  }

  /**
   * @inheritdoc
   */
  hasEntity(objectId: AcDbObjectId) {
    return this._scene.hasEntity(objectId)
  }

  /**
   * True when an entity is already in the scene or claimed by an in-flight
   * convert (including deferred glyph commits that have not called
   * `addEntity` yet).
   */
  private isEntityConvertScheduled(objectId: AcDbObjectId): boolean {
    const id = String(objectId ?? '')
    if (!id) return false
    return this.hasEntity(objectId) || this._claimedConvertObjectIds.has(id)
  }

  /**
   * True when the id is either already in the scene or claimed by an in-flight
   * convert (see {@link isEntityConvertScheduled}).
   */
  hasOrSchedulesEntity(objectId: AcDbObjectId): boolean {
    return this.isEntityConvertScheduled(objectId)
  }

  /**
   * True when an id that was queued, claimed or committed is still a live
   * object of its database.
   *
   * `AcDbDatabase.getObjectById()` resolves through the handle registry, which
   * is registered on append and released on erase, so an erased object answers
   * `undefined` even while the view still holds a reference to it. Temporary
   * handles are never registered by design (they are re-minted on commit), and
   * a view can host an entity that has no database yet (clipboard / markup
   * overlays), so both cases are treated as "cannot judge, keep".
   */
  private isEntityStillInDatabase(
    entity: AcDbEntity,
    objectId: string
  ): boolean {
    if (!objectId || objectId.startsWith(TEMP_OBJECT_ID_PREFIX)) return true
    const db = entity.database
    if (!db) return true
    return db.getObjectById(objectId) !== undefined
  }

  /**
   * Final validity gate for one convert task.
   *
   * A conversion can outlive the state it was started for: the document may be
   * replaced (session token), the entity may be updated by a MOVE wave
   * (revision), the entity may be erased (tombstone), or the database object
   * may be gone without the view hearing about it (registry). All four are
   * checked, because an id alone is not an identity: ERASE → Undo restores the
   * *same* id while the task started before the erase must still be treated as
   * stale.
   */
  private isConvertCurrent(
    entity: AcDbEntity | undefined,
    objectId: string,
    convertGen: number,
    epoch: number,
    stage: 'claimed' | 'commit'
  ): boolean {
    if (epoch !== this._convertEpoch) {
      this._staleConvertRejections.session++
      return false
    }
    if (!objectId) return true
    if ((this._entityConvertGeneration.get(objectId) ?? 0) !== convertGen) {
      this._staleConvertRejections.revision++
      return false
    }
    if (this._erasedConvertObjectIds.has(objectId)) {
      this._staleConvertRejections.erased++
      return false
    }
    // The registry probe is the expensive half (one Map lookup per entity), so
    // keep it for the commit edge: an object that is gone by then would append
    // a drawable nobody can ever erase again.
    if (
      stage === 'commit' &&
      entity &&
      !this.isEntityStillInDatabase(entity, objectId)
    ) {
      this._staleConvertRejections.notInDatabase++
      return false
    }
    return true
  }

  /**
   * Installs a test-only pause point on the convert pipeline.
   *
   * The hook is awaited between `claimed` / `beforeCommit` / `committed` and the
   * next state transition, which turns the ERASE-versus-convert race into a
   * deterministic interleaving. Pass `null` to remove it.
   *
   * @param hook - Called with the stage and object id; may return a promise.
   */
  setConvertDebugHook(
    hook:
      | ((
          stage: AcTrConvertDebugStage,
          objectId: string
        ) => void | Promise<void>)
      | null
  ) {
    this._convertDebugHook = hook ?? undefined
  }

  /**
   * Runs the test hook for one wave-level stage and reports whether the wave may
   * continue.
   *
   * Reads the field on every call instead of caching it, so a test can drop the
   * hook from inside a paused stage. Callers guard on the return value, so a
   * production wave pays one falsy check per slice and no extra microtask.
   *
   * The hook is itself a suspension point, which means it can outlive the
   * document the wave belongs to. Returning `false` when the epoch moved keeps a
   * paused wave from converting the old entity list into the new session's scene;
   * the caller then bails out of the whole wave instead of continuing with a
   * stale reference.
   */
  private async pauseWave(
    stage: AcTrConvertDebugStage,
    epoch: number
  ): Promise<boolean> {
    const hook = this._convertDebugHook
    if (hook) {
      await hook(stage, '')
    }
    return epoch === this._convertEpoch
  }

  /**
   * Runs the test hook for one stage and reports whether the session is still
   * the one the task was started in (the hook may await for a long time).
   */
  private async runConvertDebugHook(
    stage: AcTrConvertDebugStage,
    objectId: string
  ): Promise<void> {
    if (this._convertDebugHook) {
      await this._convertDebugHook(stage, objectId)
    }
  }

  /**
   * @inheritdoc
   */
  getEntityVisible(objectId: AcDbObjectId) {
    return this._scene.getEntityVisible(objectId)
  }

  /**
   * Updates entity visibility without rebuilding batched geometry.
   */
  updateEntityVisibility(entity: AcDbEntity) {
    if (!this._scene.setEntityVisible(entity.objectId, entity.visibility)) {
      return false
    }
    this._isDirty = true
    return true
  }

  /**
   * Updates scene visibility for one entity without changing the database.
   */
  setEntitySceneVisible(objectId: AcDbObjectId, visible: boolean) {
    if (!this._scene.setEntityVisible(objectId, visible)) {
      return false
    }
    this._isDirty = true
    return true
  }

  /**
   * Reapplies session-only hidden state after an entity enters the scene.
   */
  private applySessionHiddenObjectState(objectId: AcDbObjectId) {
    if (!AcApDocManager.instance.curDocument.isObjectHidden(objectId)) {
      return
    }
    this._scene.setEntityVisible(objectId, false)
  }

  /**
   * Rebuilds scene geometry for entities whose shape or styling changed.
   *
   * Pure translations should use {@link translateEntity} instead.
   *
   * Attribute entities are drawn as part of their owning INSERT, so attribute
   * edits are remapped to the parent {@link AcDbBlockReference} before the
   * scene is updated.
   *
   * Multi-entity edits (MOVE, etc.) dispatch one `entityModified` per entity.
   * They are coalesced through {@link AcTrEntityUpdateQueue} into one wave
   * ({@link applyEntityUpdates}) sharing a single serial convert chain, instead
   * of launching parallel {@link batchConvert} runs that race on shared INSERT
   * templates and hierarchical spatial indexes.
   */
  updateEntity(entity: AcDbEntity | AcDbEntity[]) {
    const entities = this.resolveSceneUpdateEntities(
      Array.isArray(entity) ? entity : [entity]
    )
    if (entities.length === 0) return

    // Hand the work to the coalescing queue instead of converting per entity.
    // A transaction commit notifies `entityModified` once per entity in one
    // synchronous pass, so a 50,000-entity MOVE now produces one wave (one
    // batched removal, one controlled convert chain) rather than 50,000
    // independent remove → convert → commit pipelines. In-flight conversions
    // are invalidated synchronously by `onEnqueue`, not at flush time.
    this._entityUpdateQueue.enqueue(entities)
    this._isDirty = true
  }

  /**
   * Drops the drawable and invalidates in-flight conversions for one id.
   *
   * Runs at enqueue time (synchronously, for every id) so a convert that
   * started for the previous revision can never re-add the pre-update
   * drawable, even if the wave is still waiting for its flush tick.
   */
  private invalidateEntityConversion(objectId: string) {
    // Bump first: a progressive/queued convert that already captured the old
    // generation must not re-add the pre-update drawable.
    this._entityConvertGeneration.set(
      objectId,
      (this._entityConvertGeneration.get(objectId) ?? 0) + 1
    )
    // Allow reconversion: open-time batchConvert claims objectIds to prevent
    // duplicate progressive slots. A wave must release that claim or the
    // re-convert skips the entity and leaves the scene blank for it.
    this._claimedConvertObjectIds.delete(objectId)
    // Always drop world mesh-glyph instances first (even if the layout removal
    // no-ops). Grip preview may have enqueued extras under this objectId.
    AcTrMTextRenderer.getInstance().removeMeshGlyphInstances(objectId)
  }

  /**
   * Applies one coalesced render-update wave produced by
   * {@link AcTrEntityUpdateQueue}.
   *
   * Old geometry is removed in a single batched pass (Phase 1
   * {@link AcTrScene.removeEntities}), then every entity is re-converted
   * through the same {@link batchConvert} path as document open. Each entity's
   * geometry is still rebuilt; what changed is that the wave shares one
   * removal pass, one convert chain and one highlight/grip refresh instead of
   * one of each per entity.
   */
  private async applyEntityUpdates(entities: AcDbEntity[]): Promise<void> {
    if (entities.length === 0) return

    // A wave belongs to the document that queued it. The epoch is taken *before*
    // the first suspension point, not after: `applyEntityUpdates` awaits the open
    // drain and, in a debug build, a pause hook, and a document swap that lands
    // during either of them would otherwise be read as the current epoch. The
    // wave would then claim ids and commit geometry into the new session — the
    // exact "old task writes into new state" case Task D exists to rule out.
    const epoch = this._convertEpoch

    // A progressive open drain may still be converting these ids. Removing the
    // drawable while that pass is between `drawEntity` and `_scene.addEntity`
    // would let it commit stale geometry right after our removal, and the two
    // convert passes would race for the same claim. Wait for it to settle.
    if (this._convertDrainPromise) {
      await this._convertDrainPromise.catch(() => undefined)
      if (epoch !== this._convertEpoch) return
    }

    // Task D pause point: the wave is taken, but nothing has been classified,
    // removed or invalidated yet. Holding here is what makes "prefix versus
    // concurrent edit" testable instead of timing-dependent.
    if (!(await this.pauseWave('wavePrefix', epoch))) return

    // Phase timings for the report. `recordPhase` is a no-op on a disabled
    // scheduler, so this costs one branch per phase, not per entity.
    const phaseClock = this._convertScheduler
    // Phase 2.13 Task E3 - chunk the *preparation* half of the wave only.
    //
    // `classify` fills local arrays and `bump` invalidates revisions, so a yield
    // between two chunks leaves the scene exactly as it was before the wave
    // started: an outside reader observes "wave not started", never "half
    // removed". `removeEntities` stays atomic on purpose; splitting it would
    // expose drawables and a spatial index that disagree, which needs the
    // versioned ready state described in PHASE213_WAVE_PREFIX_DESIGN.md.
    //
    // Zero - the production default - adds no yield at all and restores the
    // single-task prefix byte for byte.
    const prefixChunk = Math.max(0, this._latencyExperiment.wavePrefixChunkMax)
    let phaseStart = performance.now()
    // Declared outside the `try` because the highlight refresh after the wave
    // still needs it.
    const selectedIds: AcDbObjectId[] = []
    // Entities this wave registered as pending, and how many a convert pass
    // actually took. A cancelled wave handled fewer than it promised, and the
    // difference has to come back out of the counter (see the `finally`).
    let pendingAdded = 0
    let handled = 0
    phaseClock.beginWave(performance.now())

    // `endWave` closes in a `finally`: every `return` below abandons the wave
    // for a *newer* document, and a wave left open would attribute the next
    // wave's span to this one.
    try {
      const objectIds: AcDbObjectId[] = []
      const convertible: AcDbEntity[] = []
      const seen = new Set<string>()

      for (let i = 0; i < entities.length; i++) {
        const item = entities[i]
        const objectId = String(item?.objectId ?? '')
        if (!objectId || seen.has(objectId)) continue
        seen.add(objectId)
        objectIds.push(item.objectId)
        if (this.selectionSet.has(item.objectId))
          selectedIds.push(item.objectId)
        // Erased while the id was still queued: converting it would append ghost
        // geometry for a database object that no longer exists.
        if (this._erasedConvertObjectIds.has(objectId)) continue
        convertible.push(item)
        if (prefixChunk > 0 && seen.size % prefixChunk === 0) {
          phaseClock.recordPhase('classify', performance.now() - phaseStart)
          phaseStart = performance.now()
          await phaseClock.maybeYield(performance.now())
          if (epoch !== this._convertEpoch) return
        }
      }

      // Only drop drawables that are actually in the scene. Removing a claimed id
      // that has not been committed yet would delete nothing while
      // `batchConvert` still skips it below (it sees the claim), so the entity
      // would disappear and never come back - e.g. Undo re-appending an id that
      // `entityModified` already put in this wave.
      const removable: AcDbObjectId[] = []
      for (let i = 0; i < objectIds.length; i++) {
        if (this._scene.hasEntity(objectIds[i])) removable.push(objectIds[i])
        if (prefixChunk > 0 && (i + 1) % prefixChunk === 0) {
          phaseClock.recordPhase('classify', performance.now() - phaseStart)
          phaseStart = performance.now()
          await phaseClock.maybeYield(performance.now())
          if (epoch !== this._convertEpoch) return
        }
      }
      phaseClock.recordPhase('classify', performance.now() - phaseStart)
      phaseStart = performance.now()
      if (removable.length > 0) {
        // One pass over layouts/layers/batches regardless of the wave size, so
        // 50,000 single-id removals collapse into one compaction per container.
        this._scene.removeEntities(removable)
      }
      phaseClock.recordPhase('removal', performance.now() - phaseStart)
      phaseStart = performance.now()
      this._isDirty = true

      if (convertible.length > 0) {
        // Re-assert the invalidation immediately before converting. `onEnqueue`
        // already bumped the generation, but a convert pass that started in the
        // window since then may have claimed the id again; `batchConvert` skips
        // claimed ids, so the wave would silently drop the entity.
        for (let i = 0; i < convertible.length; i++) {
          const objectId = String(convertible[i]?.objectId ?? '')
          if (!objectId) continue
          this._entityConvertGeneration.set(
            objectId,
            (this._entityConvertGeneration.get(objectId) ?? 0) + 1
          )
          this._claimedConvertObjectIds.delete(objectId)
          if (prefixChunk > 0 && (i + 1) % prefixChunk === 0) {
            phaseClock.recordPhase('bump', performance.now() - phaseStart)
            phaseStart = performance.now()
            await phaseClock.maybeYield(performance.now())
            if (epoch !== this._convertEpoch) return
          }
        }
        phaseClock.recordPhase('bump', performance.now() - phaseStart)
        // batchConvert does not self-increment: every caller owns the paired
        // "increase before convert" (see the open drain and addEntity).
        this._numOfEntitiesToProcess += convertible.length
        pendingAdded = convertible.length
        // Slice the convert so one huge wave still yields like the open drain:
        // a 50,000-entity MOVE must not block the main thread in one call.
        const sliceSize = Math.max(1, this._latencyExperiment.convertSliceMax)
        const total = convertible.length
        for (let offset = 0; offset < total; offset += sliceSize) {
          if (epoch !== this._convertEpoch) return
          if (!(await this.pauseWave('waveYieldPending', epoch))) return
          // The slice loop owns the slices, so it must own the yield too: `await`
          // on `batchConvert` resumes in a microtask and leaves the task open for
          // the whole wave (98 slices, 2834 ms in the 50k profile).
          if (await phaseClock.maybeYield(performance.now())) {
            // The epoch is re-checked *after* this stage, not before it: a
            // document swap during the yield is exactly the window this hook
            // has to be able to hold open.
            if (!(await this.pauseWave('waveYieldResumed', epoch))) return
          }
          const count = Math.min(sliceSize, total - offset)
          if (offset + sliceSize >= total) {
            if (!(await this.pauseWave('waveLastSlice', epoch))) return
          }
          const sliceStarted = performance.now()
          await this.batchConvert(convertible.slice(offset, offset + sliceSize))
          handled += count
          const sliceMs = performance.now() - sliceStarted
          phaseClock.recordSlice(sliceMs, count)
          phaseClock.recordPhase('convert', sliceMs)
          if (offset === 0) {
            if (!(await this.pauseWave('waveFirstSlice', epoch))) return
          }
        }
        if (epoch !== this._convertEpoch) return
        if (!(await this.pauseWave('waveEnd', epoch))) return
        const idleStarted = performance.now()
        await this.waitUntilDeferredGeometryIdle()
        phaseClock.recordPhase('idle', performance.now() - idleStarted)
      }
    } finally {
      // A wave abandoned for a newer document leaves the entities it never
      // converted counted as pending forever; nothing else decrements them, and
      // `getSceneReadiness()` would answer `pending-entities` for the rest of the
      // session. Restore exactly the remainder, so a cancelled wave is
      // indistinguishable from one that never ran.
      if (epoch !== this._convertEpoch && pendingAdded > handled) {
        this._numOfEntitiesToProcess = Math.max(
          0,
          this._numOfEntitiesToProcess - (pendingAdded - handled)
        )
      }
      phaseClock.endWave(performance.now())
    }

    if (selectedIds.length > 0) {
      this.highlight(selectedIds)
    }
    this._gripManager.refresh()
    this._isDirty = true
    // Settle boundary after a bulk MOVE/ERASE wave.
    this.scheduleSharedBatchSweep()
    // Not sure why texture for image entity isn't updated even if 'isDirty'
    // flag is already set to true. So add one timeout event to set 'isDirty'
    // flag to true again to make it work. One timer per wave — a bulk update
    // would otherwise schedule one timer per entity.
    setTimeout(() => {
      this._isDirty = true
    }, 100)
  }

  /**
   * Maps entities that are not independently drawn in the scene to the
   * drawable entity that must be rebuilt (for example ATTRIB → INSERT).
   */
  private resolveSceneUpdateEntities(entities: AcDbEntity[]): AcDbEntity[] {
    const db = AcApDocManager.instance.curDocument?.database
    const resolved: AcDbEntity[] = []
    const seen = new Set<AcDbObjectId>()

    for (const entity of entities) {
      let target: AcDbEntity = entity
      if (entity instanceof AcDbAttribute) {
        const owner = db?.tables.blockTable.getEntityById(entity.ownerId)
        if (!(owner instanceof AcDbBlockReference)) {
          continue
        }
        target = owner
      }

      if (seen.has(target.objectId)) continue
      seen.add(target.objectId)
      resolved.push(target)
    }

    return resolved
  }

  /**
   * @inheritdoc
   */
  addLayout(layout: AcDbLayout) {
    const btrId = layout.blockTableRecordId
    // Converters can emit a layout before its BTR link is healed (empty
    // blockTableRecordId). Skip until a real id exists — otherwise the scene
    // grows a junk layout under `''` and paper tabs stay missing.
    if (!btrId) return
    this._scene.addEmptyLayout(btrId)
    this.createLayoutViewIfNeeded(btrId)
    this._isDirty = true
  }

  /**
   * Ensures entities for `layoutBtrId` are queued for convert / already loaded.
   *
   * Open-into-paper (`$TILEMODE = 0`) activates the sheet via
   * {@link AcApDocManager.setActiveLayout} without a `layoutSwitched` event, so
   * the first-visit loader must be invoked explicitly or the canvas stays blank.
   *
   * @param layoutBtrId - Layout block table record id.
   * @param options.forceIfEmpty - When true, clear a stale `isLoaded` flag if
   *   the scene layout still has no entities so the BTR is scanned again.
   */
  ensureLayoutEntitiesLoaded(
    layoutBtrId: AcDbObjectId,
    options?: { forceIfEmpty?: boolean }
  ) {
    if (!layoutBtrId) return
    this.ensureLayoutView(layoutBtrId)
    if (options?.forceIfEmpty) {
      const layout = this._scene.layouts.get(layoutBtrId)
      if (
        layout &&
        layout.isLoaded &&
        layout.entityCount === 0 &&
        !this._loadingLayouts.has(layoutBtrId)
      ) {
        layout.isLoaded = false
      }
    }
    this.loadLayoutEntitiesIfNeeded(layoutBtrId)
  }

  /**
   * Marks a layout as already framed by an external caller (typically
   * `AcApDocManager.onAfterOpenDocument`, which zooms the startup
   * layout right after parsing). Subsequent first-visit async zoom
   * callbacks (`applyInitialZoom`, `zoomToFitDrawing(..., layoutBtrId)`)
   * for this btrId are suppressed so they do not override the
   * application layer's initial camera.
   *
   * This is the public counterpart of the `_initializedLayouts` set —
   * exposed so the application layer can stay in sync with the view's
   * notion of "which layouts have been framed already" without
   * needing access to private state.
   */
  markLayoutAsInitialized(layoutBtrId: AcDbObjectId) {
    this._initializedLayouts.add(layoutBtrId)
    this._externallyFramedLayouts.add(layoutBtrId)
  }

  /**
   * Records the Open options → Initial view choice for this document.
   *
   * Used by {@link applyInitialZoom} on the first visit to any layout that
   * was not already framed at open time.
   */
  setOpenViewMode(mode: AcApOpenViewMode, autoSavedViewFallback = false) {
    this._openViewMode = mode
    this._autoSavedViewFallback = autoSavedViewFallback
  }

  /**
   * Stops a pending {@link validateAutoSavedModelView} waiter and drops its
   * layout `viewChanged` listener.
   */
  cancelAutoSavedViewValidation() {
    const pending = this._autoSavedViewValidation
    if (!pending) return
    this._autoSavedViewValidation = null
    pending.dispose()
    pending.waiter.stop()
  }

  /**
   * Validates Auto's saved model view once the converted geometry is ready.
   * Manual camera changes and document/layout switches cancel the pending fit.
   *
   * @param savedView - Saved model-space camera bounds.
   * @param onComplete - Called after validation completes or is cancelled.
   */
  validateAutoSavedModelView(savedView: AcGeBox2d, onComplete?: () => void) {
    this.cancelAutoSavedViewValidation()
    const scene = this._scene
    const layoutView = this.activeLayoutView
    const layoutId = this.activeLayoutBtrId
    let viewChanged = false
    let completed = false
    const onViewChanged = () => {
      viewChanged = true
    }
    layoutView.events.viewChanged.addEventListener(onViewChanged)
    const dispose = () => {
      layoutView.events.viewChanged.removeEventListener(onViewChanged)
      if (this._autoSavedViewValidation?.dispose === dispose) {
        this._autoSavedViewValidation = null
      }
      if (!completed) {
        completed = true
        onComplete?.()
      }
    }
    const cancelled = () =>
      viewChanged ||
      this._scene !== scene ||
      this.activeLayoutBtrId !== layoutId ||
      this.activeLayoutView !== layoutView
    const waiter = new AcEdConditionWaiter(
      () =>
        cancelled() ||
        // An idle initial scene without drawable extents has nothing to fit.
        (!this.isProcessingEntities &&
          (this.getDrawingExtents() != null || onComplete != null)),
      () => {
        dispose()
        if (cancelled() || this.isProcessingEntities) return
        const box = acapResolveSavedModelViewFallback(
          savedView,
          this.getDrawingExtents()
        )
        if (box) {
          this.zoomTo(box)
          AcApZoomCmd.rememberOriginalView(this, layoutId)
        }
      },
      300,
      120_000
    )
    this._autoSavedViewValidation = { waiter, dispose }
    waiter.start()
  }

  /**
   * Whether the layout has already been visited (or framed by the
   * application layer), i.e. a switch to it will not run the first-visit
   * auto zoom. Lets callers that frame a layout themselves (FIND) call
   * {@link markLayoutAsInitialized} only when it is still needed.
   *
   * @param layoutBtrId Input the block table record id of the layout
   */
  isLayoutInitialized(layoutBtrId: AcDbObjectId) {
    return this._initializedLayouts.has(layoutBtrId)
  }

  /**
   * Returns the 2D box of drawable geometry in the active layout.
   *
   * Uses {@link AcTrScene.box}, which is derived from batch geometry — not
   * database header `EXTMIN`/`EXTMAX`, which are often stale on real DWGs.
   *
   * @inheritdoc
   */
  getDrawingExtents(): AcGeBox2d | undefined {
    const sceneBox = this._scene.box
    if (sceneBox && !sceneBox.isEmpty()) {
      // Pure query: no camera side effects. The orthographic depth window is
      // kept in sync by the render loop (`animate` -> `syncDepthRangeToScene`),
      // so framing paths that only read the XY box don't perturb near/far.
      return AcTrGeometryUtil.threeBox3dToGeBox2d(sceneBox)
    }
    return undefined
  }

  /**
   * Fallback depth net, NOT the primary way entity elevation is handled.
   * Tilted TEXT/MTEXT anchors are flattened to z = 0 at the source
   * (`AcTrMText.toPlanViewMTextData`), matching the rest of the plan renderer:
   * hatch and linework batches also sit at z = 0 and stack via `renderOrder`,
   * not the depth buffer. Only genuinely 3D content — 3D solids, survey /
   * point-cloud data, layers authored with a real ELEVATION — should exercise
   * this path.
   *
   * The 2D view frames on XY only, but the orthographic camera still clips by
   * depth, so a rare far-out elevation would otherwise vanish with its XY
   * on-screen. The band is measured relative to the camera plane and only ever
   * *grows* past the defaults (near<=0.1, far>=1000) beyond a tolerance, so
   * ordinary flat drawings keep their tight, high-precision window and depth
   * layering is unaffected. We deliberately do not lean on this to carry text:
   * widening near/far toward huge absolute elevations dilutes the 24-bit depth
   * buffer by ~span / 2^24 units per step, which is exactly why text is
   * flattened instead.
   */
  private syncDepthRangeToScene(sceneBox: THREE.Box3): void {
    const camera = this.internalCamera as THREE.OrthographicCamera | undefined
    if (!camera || camera.isOrthographicCamera !== true) return
    // Depth distances are measured from the camera plane (relative), so the
    // band tracks the geometry without depending on an absolute origin.
    const camZ = camera.position.z
    const margin = Math.max(1, (sceneBox.max.z - sceneBox.min.z) * 0.05)
    const neededNear = Math.min(0.1, camZ - sceneBox.max.z - margin)
    const neededFar = Math.max(1000, camZ - sceneBox.min.z + margin)
    // Grow-only with a tolerance, so incremental batch adds that nudge
    // sceneBox.z by a hair don't recompute the projection matrix every frame.
    const tol = Math.max(1, Math.abs(neededFar - neededNear) * 1e-6)
    const near =
      neededNear < camera.near - tol ? neededNear : Math.min(0.1, camera.near)
    const far =
      neededFar > camera.far + tol ? neededFar : Math.max(1000, camera.far)
    if (camera.near === near && camera.far === far) return
    camera.near = near
    camera.far = far
    camera.updateProjectionMatrix()
  }

  /**
   * Applies the initial zoom-to-fit for a layout the user just switched
   * into for the first time. Picks the best available "what should the
   * camera frame?" signal in this order:
   *
   * - **Saved + model**: VPORT `*ACTIVE`, else geometry fallback.
   * - **Saved + paper**: {@link acapResolveLayoutFrameBox} with limits
   *   trusted only when they contain real viewports (rejects template
   *   `(0,0)-(12,9)`), then viewports → layout extents → entity box.
   * - **Extents**: frame converted geometry (and paper viewports as a
   *   content proxy). Does not prefer LIMMIN/LIMMAX over drawable bounds.
   *
   * Runs through {@link AcEdConditionWaiter} so viewport / entity convert
   * finishes before framing.
   */
  private applyInitialZoom(btrId: AcDbObjectId, layout: AcDbLayout) {
    const waiter = new AcEdConditionWaiter(
      () => !this.isProcessingEntities,
      () => {
        if (this._externallyFramedLayouts.delete(btrId)) {
          return
        }

        const box = this.resolveFirstVisitFrameBox(btrId, layout)
        if (box) {
          this.zoomTo(box)
        }
        this._isDirty = true
        AcApZoomCmd.rememberOriginalView(this, btrId)

        // Open-into-paper then first Model visit: converted extents may still
        // be missing when *ACTIVE is applied. Mirror open-time Auto validation.
        if (
          this._autoSavedViewFallback &&
          this._openViewMode === AcApOpenViewMode.Saved &&
          btrId === this.modelSpaceBtrId
        ) {
          const db = AcApDocManager.instance.curDocument.database
          const aspect = this.width / Math.max(this.height, 1)
          const savedBox = db.tables.viewportTable.getActiveVportBox(aspect)
          if (savedBox) {
            this.validateAutoSavedModelView(savedBox)
          }
        }
      },
      300,
      0
    )
    waiter.start()
  }

  /**
   * Resolves the camera box for a layout's first visit from
   * {@link _openViewMode}.
   */
  private resolveFirstVisitFrameBox(
    btrId: AcDbObjectId,
    layout: AcDbLayout
  ): AcGeBox2d | undefined {
    const isModelSpace = btrId === this.modelSpaceBtrId
    const wantSaved = this._openViewMode === AcApOpenViewMode.Saved

    if (wantSaved && isModelSpace) {
      const db = AcApDocManager.instance.curDocument.database
      const aspect = this.width / Math.max(this.height, 1)
      const savedBox = db.tables.viewportTable.getActiveVportBox(aspect)
      if (savedBox) {
        return (
          (this._autoSavedViewFallback &&
            acapResolveSavedModelViewFallback(
              savedBox,
              this.getDrawingExtents()
            )) ||
          savedBox
        )
      }
    }

    const layoutView = this._layoutViewManager.getAt(btrId)
    const extents = layout.extents
    const layoutExtents =
      extents && !extents.isEmpty()
        ? {
            min: { x: extents.min.x, y: extents.min.y },
            max: { x: extents.max.x, y: extents.max.y }
          }
        : undefined
    const entityBox = this.getDrawingExtents()
    const viewportsBox = layoutView?.viewportsBoundingBox

    if (wantSaved && !isModelSpace) {
      // Paper Saved: trust LIMMIN/LIMMAX only when they contain viewports.
      return acapResolveLayoutFrameBox({
        limits: layout.limits,
        viewportsBox,
        layoutExtents,
        entityBox
      })?.box
    }

    // Extents (any layout), or Saved model fallback without *ACTIVE:
    // prefer drawable content; never lead with template model/paper limits.
    return acapResolveContentFrameBox({
      isModelSpace,
      viewportsBox,
      layoutExtents,
      entityBox
    })?.box
  }

  /**
   * Invalidates in-flight progressive convert and empties convert / deferred
   * queues without tearing down the renderer or DOM.
   *
   * Call before {@link AcApDocManager.destroy} tears down documents so
   * in-flight commits do not keep reading the manager singleton.
   */
  abortConversion() {
    // Invalidate any in-flight progressive convert so it neither paints into
    // the cleared scene nor double-decrements the processing counter.
    this._convertEpoch++
    // Drop queued render updates too: their wave would otherwise run against
    // the next document's scene and convert stale entities into it.
    this._entityUpdateQueue.cancel()
    this.clearFontLoadedRedrawTimer()
    this.clearMeshGlyphFlushTimer()
    this._convertQueue.length = 0
    this._viewportRepairOwnerIds.clear()
    this._numOfEntitiesToProcess = 0
    this._claimedConvertObjectIds.clear()
    this._entityConvertGeneration.clear()
    this._erasedConvertObjectIds.clear()
    this.cancelOpenLineworkFrame()
    this.resetDeferredGeometryQueue()
    this._entityProcessingIdleAt = 0
    this.resetSceneLifecycle()
  }

  /**
   * Closes the current scene lifecycle: invalidates pending-work tokens and the
   * deferred empty-batch sweep.
   *
   * Called from every path that detaches the scene from a document, so a token
   * or timer held by the outgoing document cannot keep the incoming one busy.
   */
  private resetSceneLifecycle() {
    this._sceneWork.reset()
    if (this._sharedBatchSweepTimer !== null) {
      clearTimeout(this._sharedBatchSweepTimer)
      this._sharedBatchSweepTimer = null
    }
  }

  /**
   * @inheritdoc
   */
  clear() {
    this._regenCameras.clear()
    this._lineWeightGeometryReady = false
    this.resetScene()
  }

  /**
   * Clears converted content before `database.regen()` while keeping what
   * the user is looking at.
   *
   * Unlike {@link clear}, which is meant for document open / close, every
   * layout keeps its camera (re-applied when the regen recreates its view)
   * and already-framed layouts are not auto-zoomed again on their next visit.
   */
  clearForRegen() {
    this._layoutViewManager.forEach(layoutView => {
      const camera = layoutView.internalCamera
      this._regenCameras.set(layoutView.layoutBtrId, {
        center: { x: camera.position.x, y: camera.position.y },
        zoom: camera.zoom
      })
    })
    const initializedLayouts = new Set(this._initializedLayouts)
    const openViewMode = this._openViewMode
    const autoSavedViewFallback = this._autoSavedViewFallback
    this.resetScene()
    this._initializedLayouts = initializedLayouts
    this._openViewMode = openViewMode
    this._autoSavedViewFallback = autoSavedViewFallback
  }

  /**
   * Tears down scene content and layout views shared by {@link clear} and
   * {@link clearForRegen}.
   */
  private resetScene() {
    this.abortConversion()
    this.cancelAutoSavedViewValidation()
    // Scene.clear keeps active/model BTR ids (regen reuses them). Capture
    // before layouts are dropped so we can rebind cameras afterward.
    const activeLayoutBtrId = this._scene.activeLayoutBtrId
    const modelSpaceBtrId = this._scene.modelSpaceBtrId
    this._scene.clear()
    // Layout views hold cameras for prior BTR ids — drop them with the
    // scene so a later open cannot activate a stale handle. Regen and
    // same-document clear still need an active layout view, so rebind
    // empty views for the ids the scene retained.
    this._layoutViewManager = new AcTrLayoutViewManager()
    if (activeLayoutBtrId) {
      this.ensureLayoutView(activeLayoutBtrId)
      this._layoutViewManager.activeLayoutBtrId = activeLayoutBtrId
    }
    if (modelSpaceBtrId && modelSpaceBtrId !== activeLayoutBtrId) {
      this.ensureLayoutView(modelSpaceBtrId)
    }
    // Scene teardown orphans InstancedMeshes — drop singleton slot maps too.
    AcTrMTextRenderer.getInstance().resetMeshGlyphBatch()
    this._renderer.resetDrawOrderZ()
    this._isDirty = true
    this._missedImages.clear()
    this._initializedLayouts.clear()
    this._externallyFramedLayouts.clear()
    this._openViewMode = AcApOpenViewMode.Extents
    this._autoSavedViewFallback = false
    this._loadingLayouts.clear()
    this._convertingLayers.clear()
    this._renderer.dispose()
    // Drop block templates when the scene is torn down (next open / close).
    AcDbRenderingCache.instance.clear()
    eventBus.emit('missed-data-changed', {})
  }

  /**
   * Captures GPU/camera/selection state so another document can occupy this view.
   *
   * @returns Parked state owned by {@link AcApDocSession} until restore.
   */
  captureSessionState(): AcTrViewSessionState {
    this.clearMeshGlyphFlushTimer()
    return {
      scene: this._scene,
      layoutViewManager: this._layoutViewManager,
      initializedLayouts: this._initializedLayouts,
      externallyFramedLayouts: this._externallyFramedLayouts,
      openViewMode: this._openViewMode,
      autoSavedViewFallback: this._autoSavedViewFallback,
      loadingLayouts: this._loadingLayouts,
      missedImages: this._missedImages,
      missedFonts: this._renderer.snapshotMissedFonts(),
      selectionIds: this.selectionSet.ids,
      lineWeightGeometryReady: this._lineWeightGeometryReady,
      // Detach so the next document cannot pick/highlight this one's glyphs.
      meshGlyphBatch: AcTrMTextRenderer.getInstance().detachMeshGlyphBatch()
    }
  }

  /**
   * Restores a parked document onto this shared view without disposing the renderer.
   *
   * @param state - Snapshot previously returned by {@link captureSessionState} or {@link beginNewSession}.
   */
  restoreSessionState(state: AcTrViewSessionState): void {
    this._convertEpoch++
    this._entityUpdateQueue.cancel()
    this.clearFontLoadedRedrawTimer()
    this.clearMeshGlyphFlushTimer()
    this.cancelOpenLineworkFrame()
    this.cancelAutoSavedViewValidation()
    this._convertQueue.length = 0
    this._viewportRepairOwnerIds.clear()
    this._numOfEntitiesToProcess = 0
    this._claimedConvertObjectIds.clear()
    this._entityConvertGeneration.clear()
    this._erasedConvertObjectIds.clear()
    this.resetDeferredGeometryQueue()
    this._entityProcessingIdleAt = 0
    this.resetSceneLifecycle()
    this._regenCameras.clear()
    this._scene = state.scene
    this._layoutViewManager = state.layoutViewManager
    this._initializedLayouts = state.initializedLayouts
    this._externallyFramedLayouts = state.externallyFramedLayouts
    this._openViewMode = state.openViewMode ?? AcApOpenViewMode.Extents
    this._autoSavedViewFallback = state.autoSavedViewFallback ?? false
    this._loadingLayouts = state.loadingLayouts
    this._missedImages = state.missedImages
    this._lineWeightGeometryReady = state.lineWeightGeometryReady ?? false
    this._renderer.replaceMissedFonts(state.missedFonts ?? {})
    AcTrMTextRenderer.getInstance().attachMeshGlyphBatch(state.meshGlyphBatch)
    this.rebindLayerAppearance()
    this._layoutViewManager.resize(this.width, this.height)
    this.selectionSet.clear()
    if (state.selectionIds.length > 0) {
      this.selectionSet.add(state.selectionIds)
    }
    this._isDirty = true
    eventBus.emit('missed-data-changed', {})
  }

  /**
   * Detaches the current scene and installs an empty one for a newly opened document.
   *
   * @returns Parked state of the previous document.
   */
  beginNewSession(): AcTrViewSessionState {
    const parked = this.captureSessionState()
    this._convertEpoch++
    this._entityUpdateQueue.cancel()
    this.clearFontLoadedRedrawTimer()
    this.cancelOpenLineworkFrame()
    this.cancelAutoSavedViewValidation()
    this._convertQueue.length = 0
    this._viewportRepairOwnerIds.clear()
    this._numOfEntitiesToProcess = 0
    this._claimedConvertObjectIds.clear()
    this._entityConvertGeneration.clear()
    this._erasedConvertObjectIds.clear()
    this.resetDeferredGeometryQueue()
    this._entityProcessingIdleAt = 0
    this.resetSceneLifecycle()
    this._regenCameras.clear()
    this._lineWeightGeometryReady = false
    this._scene = this.createScene()
    this._layoutViewManager = new AcTrLayoutViewManager()
    this._initializedLayouts = new Set()
    this._externallyFramedLayouts = new Set()
    this._openViewMode = AcApOpenViewMode.Extents
    this._autoSavedViewFallback = false
    this._loadingLayouts = new Set()
    this._missedImages = new Map()
    this._renderer.clearMissedFonts()
    this.rebindLayerAppearance()
    this.selectionSet.clear()
    this._isDirty = true
    eventBus.emit('missed-data-changed', {})
    return parked
  }

  /**
   * Disposes GPU resources for a parked session that is being closed.
   *
   * @param state - Parked snapshot to discard.
   */
  disposeSessionState(state: AcTrViewSessionState): void {
    state.meshGlyphBatch.dispose()
    state.scene.clear()
    state.layoutViewManager = new AcTrLayoutViewManager()
    state.initializedLayouts.clear()
    state.externallyFramedLayouts.clear()
    state.loadingLayouts.clear()
    state.missedImages.clear()
    state.missedFonts = {}
    state.selectionIds = []
  }

  /**
   * Recreates the layer-appearance controller after the scene is swapped.
   */
  private rebindLayerAppearance() {
    this._layerAppearance = new AcTrLayerAppearanceController(
      this._scene,
      this._renderer
    )
  }

  /**
   * True when this view is the document manager's live canvas.
   * Satellite/preview views must ignore global shortcuts and layout switches.
   * Returns false when no manager exists so post-destroy key handlers do not
   * reach {@link AcApDocManager.instance}.
   */
  private isActiveManagedView(): boolean {
    const singleton = AcApDocManager as unknown as {
      _instance?: { curView?: AcTrView2d }
    }
    const current = singleton._instance?.curView
    return current != null && current === this
  }

  /**
   * Moves keyboard focus into the viewer container after canvas interaction so
   * document-level shortcuts stay scoped to this view.
   *
   * Skips host editable fields so wheel-over-canvas does not interrupt typing.
   */
  private focusViewerForShortcuts() {
    const active = document.activeElement
    if (active instanceof Node && this.container.contains(active)) {
      return
    }
    if (
      active instanceof HTMLElement &&
      (active.tagName === 'INPUT' ||
        active.tagName === 'TEXTAREA' ||
        active.isContentEditable)
    ) {
      return
    }
    this.container.focus({ preventScroll: true })
  }

  /**
   * True when the key event originated from (or is focused within) this view.
   */
  private isShortcutEventInsideViewer(e: KeyboardEvent): boolean {
    const target = e.target
    if (target instanceof Node && this.container.contains(target)) {
      return true
    }
    const active = document.activeElement
    return active instanceof Node && this.container.contains(active)
  }

  /**
   * AutoCAD Ctrl+9 is app-wide: allow it when focus is on the page body, the
   * canvas/command line, or viewer chrome that wraps the canvas (ribbon /
   * status bar). Skip only when focus is in an unrelated host-page field.
   */
  private isCommandLineToggleEventAllowed(e: KeyboardEvent): boolean {
    if (this.isShortcutEventInsideViewer(e)) return true

    const active = document.activeElement
    if (
      !active ||
      active === document.body ||
      active === document.documentElement
    ) {
      return true
    }

    const shell =
      this.container.closest('.ml-cad-layout') ??
      this.container.closest('.ml-cad-viewer-container') ??
      this.container.parentElement
    return !!(shell && active instanceof Node && shell.contains(active))
  }

  /**
   * Appends entities to the convert queue. Not `push(...entities)`: one
   * commit can carry hundreds of thousands of entities (e.g. a PDF import),
   * which exceeds the engine's argument limit and throws "Maximum call stack
   * size exceeded".
   */
  private enqueueConvert(entities: readonly AcDbEntity[]) {
    const queue = this._convertQueue
    for (let i = 0; i < entities.length; i++) queue.push(entities[i])
  }

  /**
   * Drains the convert queue on a single serial worker so ENTITY flush chunks
   * can enqueue without overlapping multiple {@link batchConvert} runs (which
   * spikes heap on large drawings).
   *
   * Concurrent callers share the same promise; if more entities are queued
   * after a drain finishes, a follow-up drain is started.
   */
  private async drainConvertQueue(): Promise<void> {
    if (this._convertDrainPromise) {
      await this._convertDrainPromise
      if (this._convertQueue.length > 0) {
        await this.drainConvertQueue()
      }
      return
    }

    // Token for the drain's own tail: `_numOfEntitiesToProcess` reaches zero
    // when the last entity commits, but viewport repair and the final flush
    // still run after it. Without this a readiness poll can answer "settled"
    // in that window.
    const release = this._sceneWork.begin('convert-drain')
    this._convertDrainPromise = this.runConvertDrain().finally(() => {
      this._convertDrainPromise = null
      release()
    })

    await this._convertDrainPromise
  }

  /**
   * Converts the queued entities in slices, active layout first.
   *
   * `drainConvertQueue` used to hand the whole queue to one
   * {@link batchConvert}. Model-space block references queued ahead of the
   * sheet then blocked the sheet's frame and viewports for the entire batch,
   * and a layout activated during that batch stayed starved until it
   * finished. Slices return here so a newly active layout is ordered ahead
   * of the remainder. Paper-active opens use a modest slice budget so the
   * sheet can paint soon; model-active opens match the inner
   * {@link batchConvert} yield cadence and grow slices for throughput so
   * Model-first drawings are not slowed by fine outer slicing. Headless
   * opens (`cooperativeYield === false`) still convert in one batch after
   * that reorder.
   */
  private async runConvertDrain(): Promise<void> {
    const epoch = this._convertEpoch
    const interactive = this._cooperativeYield
    // Model-first opens start at max slice so throughput matches a single
    // batchConvert; paper-first stays at 1 so the sheet can paint in small
    // bites. Layout switches reset slice below.
    let slice = !interactive
      ? Number.POSITIVE_INFINITY
      : this.activeLayoutBtrId === this.modelSpaceBtrId
        ? this._latencyExperiment.convertSliceMax
        : 1
    let lastYieldAt = performance.now()
    // Pause while the work is still *in* `_convertQueue` and nothing is
    // claimed. Every other stage is already past the claim, so an ERASE that
    // lands here is the queued-but-unclaimed case and cannot be reproduced
    // from them. Production never installs a hook.
    if (this._convertDebugHook && this._convertQueue.length > 0) {
      await this.runConvertDebugHook(
        'queued',
        String(this._convertQueue[0]?.objectId ?? '')
      )
      if (this._convertEpoch !== epoch) return
    }
    let state = createConvertPending(
      this._convertQueue.splice(0, this._convertQueue.length),
      this.activeLayoutBtrId
    )
    this.repairViewportViewsFor(state.activeOwnerId)

    while (
      state.cursor < state.pending.length ||
      this._convertQueue.length > 0
    ) {
      if (this._convertEpoch !== epoch) return

      const queued = this._convertQueue.splice(0, this._convertQueue.length)
      const activeNow = this.activeLayoutBtrId
      const activeChanged = activeNow !== state.activeOwnerId
      state = absorbConvertQueue(state, queued, activeNow)
      if (activeChanged) {
        this.repairViewportViewsFor(activeNow)
        // Drop back to a small slice so the newly active layout's own
        // entities are not buried inside a leftover large model-space bite.
        if (interactive) slice = 1
      }
      this.flushViewportViewRepairs()

      if (state.cursor >= state.pending.length) break

      const end = Math.min(state.pending.length, state.cursor + slice)
      const startedAt = performance.now()
      await this.batchConvert(state.pending.slice(state.cursor, end))
      this._convertPhaseMs.convertDrain += performance.now() - startedAt
      state.cursor = end
      if (this._convertEpoch !== epoch) return

      if (!interactive) continue

      const took = performance.now() - startedAt
      const modelActive = state.activeOwnerId === this.modelSpaceBtrId
      // Model-first opens only need occasional slice boundaries so a sheet
      // activated mid-load can jump the queue. Progressive uses a tighter
      // budget so input stays responsive after the overlay hides.
      const modelYieldBudget = this._progressiveRendering
        ? this._latencyExperiment.progressiveOpenYieldBudgetMs
        : this._latencyExperiment.openConvertYieldBudgetMs
      const budget = modelActive
        ? modelYieldBudget
        : this._latencyExperiment.convertSliceBudgetMs
      slice = adaptConvertSliceSize({
        slice,
        tookMs: took,
        budgetMs: budget,
        maxSlice: this._latencyExperiment.convertSliceMax,
        // Fine 2× growth only while a paper sheet still needs converting.
        // Model-active (or paper already drained) prefers 4× throughput.
        activeLayoutPending: !modelActive && hasPendingActiveOwner(state)
      })
      if (
        this._progressiveRendering &&
        this.isProgressiveGesturePauseActive()
      ) {
        await new Promise<void>(resolve => setTimeout(resolve, 0))
        while (performance.now() < this._progressiveInputPauseUntil) {
          await new Promise<void>(resolve => setTimeout(resolve, 16))
        }
        lastYieldAt = performance.now()
        if (this._convertEpoch !== epoch) return
      } else if (
        this._progressiveRendering &&
        this.isProgressiveDiscreteInputPending()
      ) {
        await new Promise<void>(resolve => setTimeout(resolve, 0))
        lastYieldAt = performance.now()
        if (this._convertEpoch !== epoch) return
      } else if (performance.now() - lastYieldAt >= budget) {
        await new Promise<void>(resolve => setTimeout(resolve, 0))
        lastYieldAt = performance.now()
        if (this._convertEpoch !== epoch) return
      }
    }

    this.repairViewportViewsFor(this.activeLayoutBtrId)
    this.flushViewportViewRepairs()
    // Settle boundary: a drain that dropped block instances may have left
    // shared batches empty. Sweeping here (not inside the removal path) is what
    // keeps `ERASE → Undo` from disposing and rebuilding the same instance
    // buffer every round.
    this.scheduleSharedBatchSweep()
  }

  /**
   * Creates missing {@link AcTrViewportView}s for one paper layout.
   *
   * Safe to call before the layout's entities have been committed to the
   * scene: the database block table record already holds the viewports.
   * Model space is skipped so a large model is not walked on every slice.
   *
   * @param layoutBtrId - Block table record id of the layout to repair.
   */
  private repairViewportViewsFor(layoutBtrId: string) {
    if (!layoutBtrId || layoutBtrId === this.modelSpaceBtrId) return
    const layoutView = this._layoutViewManager.getAt(layoutBtrId)
    if (!layoutView || layoutView.viewportCount > 0) {
      if (layoutView && layoutView.viewportCount > 0) {
        this._viewportRepairOwnerIds.delete(layoutBtrId)
      }
      return
    }
    try {
      const db = AcApDocManager.instance.curDocument?.database
      const blockTableRecord = db?.tables.blockTable.getIdAt(layoutBtrId)
      if (!blockTableRecord) return
      const before = layoutView.viewportCount
      this.ensureViewportViews(blockTableRecord, layoutView)
      if (layoutView.viewportCount > before) {
        this._isDirty = true
      }
      // The block table record was readable. Drop the id even when every
      // viewport was the default paper-space one, so a model-sized record
      // is not walked again on the next slice.
      this._viewportRepairOwnerIds.delete(layoutBtrId)
    } catch (error) {
      log.error('[AcTrView2d] Error repairing viewport views:', error)
    }
  }

  /**
   * Retries viewport-view creation for owners recorded while their layout
   * view did not exist yet.
   */
  private flushViewportViewRepairs() {
    if (this._viewportRepairOwnerIds.size === 0) return
    const ownerIds = Array.from(this._viewportRepairOwnerIds)
    for (let i = 0; i < ownerIds.length; i++) {
      this.repairViewportViewsFor(ownerIds[i])
    }
  }

  /**
   * Marks the canvas dirty for progressive open, throttled to avoid painting
   * on every entity (which dominated total open time).
   *
   * Does not stamp {@link _lastProgressivePaintAt} — that updates only when
   * {@link animate} actually paints. Does not set
   * {@link _progressivePaintUrgent}; camera moves do that so pan/zoom stay
   * immediate while convert-driven paints remain rare.
   */
  private markProgressiveDirty(force = false) {
    const now = performance.now()
    if (
      force ||
      now - this._lastProgressivePaintAt >=
        AcTrView2d.PROGRESSIVE_OPEN_PAINT_INTERVAL_MS
    ) {
      this._isDirty = true
    }
  }

  /**
   * Interactive non-progressive open: dirty the canvas so {@link animate} can
   * refresh under "Rendering drawing ...". Headless (`cooperativeYield`
   * false) leaves this unset; the pool-drain / convert-end dirty is enough.
   * {@link animate} applies {@link NON_PROGRESSIVE_OPEN_PAINT_INTERVAL_MS}.
   */
  private markInteractiveOpenDirty() {
    if (this._progressiveRendering || !this._cooperativeYield) {
      return
    }
    this._isDirty = true
  }

  /**
   * True when this frame's WebGL paint should count toward OPENPROF mid-open
   * paints and use the open-time throttle (unless the camera marked urgent).
   */
  private shouldCountMidOpenPaint(
    stillLoading: boolean,
    sceneBusy: boolean
  ): boolean {
    return (
      (this._progressiveRendering && stillLoading) ||
      (!this._progressiveRendering && this._cooperativeYield && sceneBusy)
    )
  }

  /**
   * @inheritdoc
   */
  highlight(ids: AcDbObjectId[]) {
    if (!this.entitySelectionEnabled) return
    this._isDirty = this._scene.select(ids)
  }

  /**
   * @inheritdoc
   */
  unhighlight(ids: AcDbObjectId[]) {
    this._isDirty = this._scene.unselect(ids)
  }

  /**
   * Enables compare-display coloring on non-overlay layouts of this view.
   * Pass an overlay {@link AcTrLayout} to color a reference overlay separately.
   *
   * @param options - Compare colors and per-entity role overrides.
   * @param targetLayout - Overlay layout to color; omit for the main scene.
   */
  setCompareDisplay(
    options: AcApCompareDisplayOptions,
    targetLayout?: AcTrLayout
  ) {
    const baseColor = options.baseColor ?? options.colors?.unchanged ?? 0x9ca3af
    const mapped = {
      enabled: options.enabled,
      baseColor,
      colors: {
        deleted: options.colors?.deleted,
        added: options.colors?.added,
        modified: options.colors?.modified
      },
      overrides: options.overrides
    }
    if (targetLayout) {
      targetLayout.setCompareDisplay(mapped)
    } else {
      this._scene.setCompareDisplay(mapped)
      // TrueType TEXT/MTEXT glyphs are InstancedMeshes outside BatchedGroup;
      // without this, reading mode leaves them in their authored colours.
      AcTrMTextRenderer.getInstance().setMeshGlyphCompareDisplay({
        enabled: options.enabled,
        baseColor
      })
    }
    this._isDirty = true
  }

  stopAnimationLoop() {
    if (this._rafId != null) {
      cancelAnimationFrame(this._rafId)
      this._rafId = null
    }
  }

  /**
   * Releases canvas DOM, WebGL context, convert work, and listeners.
   *
   * Call when this view will no longer be used (manager destroy / split
   * view teardown). Safe to call more than once.
   */
  dispose() {
    if (this._viewDisposed) return
    this._viewDisposed = true

    // Stop convert before tearing down documents/singletons that commit paths read.
    this.abortConversion()

    this._disposeCanvasTouchCallout?.()
    this._disposeCanvasTouchCallout = undefined
    this._disposeProgressiveInputWatch?.()
    this._disposeProgressiveInputWatch = undefined
    this._disposeMobileBoxGesture?.()
    this._disposeMobileBoxGesture = undefined
    this._viewDomAbort.abort()

    if (this._onFontNotFound) {
      this._renderer.events.fontNotFound.removeEventListener(
        this._onFontNotFound
      )
    }
    if (this._onFontLoaded) {
      this._renderer.events.fontLoaded.removeEventListener(this._onFontLoaded)
    }
    if (this._onSysVarChanged) {
      AcDbSysVarManager.instance().events.sysVarChanged.removeEventListener(
        this._onSysVarChanged
      )
    }
    if (this._linetypeScaleRegenTimer != null) {
      clearTimeout(this._linetypeScaleRegenTimer)
      this._linetypeScaleRegenTimer = null
    }
    if (this._onSettingsModified) {
      AcApSettingManager.instance.events.modified.removeEventListener(
        this._onSettingsModified
      )
    }
    if (this._onLayoutSwitched) {
      acdbHostApplicationServices().layoutManager.events.layoutSwitched.removeEventListener(
        this._onLayoutSwitched
      )
    }
    if (this._onUcsChanged) {
      AcApUcsService.events.ucsChanged.removeEventListener(this._onUcsChanged)
      this._onUcsChanged = undefined
    }
    this._ucsIconController?.dispose()
    this._ucsIconController = null
    this._ucsIconOverlay?.dispose()
    this._ucsIconOverlay = null
    if (this._onViewCubeLocaleChanged) {
      AcApI18n.events.localeChanged.removeEventListener(
        this._onViewCubeLocaleChanged
      )
      this._onViewCubeLocaleChanged = undefined
    }
    this._viewCubeCompassController?.dispose()
    this._viewCubeCompassController = null
    this._viewCubeCompassOverlay?.dispose()
    this._viewCubeCompassOverlay = null
    if (this._onCommandWillStartHitTest) {
      this.editor.events.commandWillStart.removeEventListener(
        this._onCommandWillStartHitTest
      )
    }
    if (this._onCommandEndedHitTest) {
      this.editor.events.commandEnded.removeEventListener(
        this._onCommandEndedHitTest
      )
    }

    this._gripManager.dispose()
    this.clearFontLoadedRedrawTimer()
    this.cancelOpenLineworkFrame()
    this.stopAnimationLoop()

    this.selectionSet.clear()
    this.htmlTransientManager.dispose()
    // Mesh-glyph compare lives on the MTextRenderer singleton; clear it so a
    // replacement view does not inherit reading-mode tint from this one.
    AcTrMTextRenderer.getInstance().setMeshGlyphCompareDisplay({
      enabled: false
    })
    this._scene.clear()
    this._renderer.dispose()
    AcDbRenderingCache.instance.clear()

    const webgl = this._renderer.internalRenderer
    webgl.dispose()
    webgl.forceContextLoss()

    this.canvas.remove()
    this._css2dRenderer.domElement.remove()
    this._stats.dom.remove()

    // Editor / command line / ResizeObserver (after canvas/CSS2D removed).
    super.dispose()
  }

  /**
   * @inheritdoc
   */
  onHover(id: AcDbObjectId) {
    if (!this.entitySelectionEnabled) return
    this._isDirty = this._scene.hover([id])
  }

  /**
   * @inheritdoc
   */
  onUnhover(id: AcDbObjectId) {
    this._isDirty = this._scene.unhover([id])
  }

  protected createScene() {
    return new AcTrScene()
  }

  private createStats(show?: boolean) {
    const stats = new Stats()
    document.body.appendChild(stats.dom)

    // Show Stats component at the right-bottom corner of the window
    const statsDom = stats.dom
    statsDom.style.position = 'fixed'
    statsDom.style.inset = 'unset'
    statsDom.style.bottom = '30px'
    statsDom.style.right = '0px'
    this.toggleStatsVisibility(stats, show)
    return stats
  }

  protected onWindowResize() {
    // Refresh size first, then sync WebGL / CSS2D / frustum before notifying
    // listeners so `worldToScreen` consumers see the new projection.
    this.refreshViewSize()
    this._renderer.setSize(this.width, this.height)
    this._css2dRenderer.setSize(this.width, this.height)
    this._layoutViewManager.resize(this.width, this.height)
    this._isDirty = true
    this.events.viewResize.dispatch({
      width: this.width,
      height: this.height
    })
    // CSS2D badges reproject via `_isDirty`. Canvas overlays (measure /
    // markup strokes, live preview) paint with `worldToScreen` and listen to
    // `viewChanged` only — resize must notify them too.
    this.events.viewChanged.dispatch()
  }

  private animate = () => {
    this._rafId = requestAnimationFrame(this.animate)

    // Sole driver of the orthographic depth window: keep near/far covering the
    // scene's (rare, non-text) elevation span every frame so far-out entities
    // are never clipped, independent of which framing path ran. Queries like
    // getDrawingExtents stay side-effect free (see syncDepthRangeToScene).
    const sceneBox = this._scene.box
    if (sceneBox && !sceneBox.isEmpty()) this.syncDepthRangeToScene(sceneBox)

    this.events.renderFrame.dispatch({
      render: this._renderer,
      camera: this.internalCamera
    })
    this._ucsIconOverlay?.update(this)
    this._ucsIconController?.sync()
    this._viewCubeCompassController?.sync()

    const stillLoading = this._numOfEntitiesToProcess > 0
    const sceneBusy = stillLoading || this._pendingGeometryJobs > 0
    // Headless non-progressive (`cooperativeYield` false): skip WebGL until
    // idle. Export reads scene batches, not the framebuffer, and software
    // WebGL + uncapped rAF spent most of open time rasterizing. Interactive
    // non-progressive still paints under "Rendering drawing ..." — throttled
    // below so each glyph completion does not redraw the full scene.
    const deferRenderWhileLoading =
      !this._progressiveRendering && !this._cooperativeYield && sceneBusy
    if (!this._isDirty && !this._htmlDirty && !sceneBusy) {
      return
    }
    if (deferRenderWhileLoading) return
    if (!this._isDirty && !this._htmlDirty) return

    // Mid-open throttle: progressive convert paints, and interactive
    // non-progressive paints while the scene is still busy. Camera changes
    // set `_progressivePaintUrgent` so pan/zoom still redraw now.
    const countMidOpenPaint = this.shouldCountMidOpenPaint(
      stillLoading,
      sceneBusy
    )
    const throttleOpenPaint =
      this._isDirty && !this._progressivePaintUrgent && countMidOpenPaint
    if (throttleOpenPaint) {
      const intervalMs = this._progressiveRendering
        ? AcTrView2d.PROGRESSIVE_OPEN_PAINT_INTERVAL_MS
        : this._backgroundTextLoading && !stillLoading
          ? AcTrView2d.TEXT_STREAM_PAINT_INTERVAL_MS
          : AcTrView2d.NON_PROGRESSIVE_OPEN_PAINT_INTERVAL_MS
      if (performance.now() - this._lastProgressivePaintAt < intervalMs) {
        return
      }
    }

    let needsRedraw = false
    if (this._isDirty) {
      if (countMidOpenPaint) {
        this._progressivePaintCount++
        this._lastProgressivePaintAt = performance.now()
        this._progressivePaintUrgent = false
      }
      try {
        const layoutView = this._layoutViewManager.activeLayoutView
        if (layoutView) {
          needsRedraw = layoutView.render(this._scene)
          this._sceneRenderCount++
        }
      } catch (error) {
        this._sceneRenderFailureCount++
        throw error
      }
    }
    // Camera / WebGL dirty also reprojects CSS2D overlays. HTML-only dirty
    // skips the WebGL pass so measurement badges and markup DOM can update
    // without clearing and redrawing the drawing.
    if (this.internalCamera && (this._isDirty || this._htmlDirty)) {
      this._css2dRenderer.render(this._scene.internalScene, this.internalCamera)
    }
    this._stats?.update()
    // Do not re-dirty every frame during progressive open — paint is throttled
    // from geometry batches to keep total open time down. Counter hitting 0
    // still forces a final dirty in decreaseNumOfEntitiesToProcess().
    this._isDirty = needsRedraw
    this._htmlDirty = false
  }

  private startAnimationLoop() {
    if (this._rafId == null) {
      this._rafId = requestAnimationFrame(this.animate)
    }
  }

  /**
   * Create the layout view with the specified block table record id.
   * @param layoutBtrId Input the block table record id associated with the layout view.
   */
  private createLayoutViewIfNeeded(layoutBtrId: AcDbObjectId) {
    let layoutView = this._layoutViewManager.getAt(layoutBtrId)
    if (layoutView == null) {
      layoutView = new AcTrLayoutView(
        this._renderer,
        layoutBtrId,
        this.width,
        this.height
      )
      layoutView.events.viewChanged.addEventListener(() => {
        this._progressiveOpenFit.onLayoutViewChanged()
        this._isDirty = true
        // Bypass mid-open paint throttle so pan/zoom (and incremental fit)
        // remain visible while convert continues.
        if (this._progressiveRendering && this._numOfEntitiesToProcess > 0) {
          this._progressivePaintUrgent = true
        }
        this.events.viewChanged.dispatch()
        this.clearHover()
      })
      const regenCamera = this._regenCameras.get(layoutBtrId)
      if (regenCamera) {
        this._regenCameras.delete(layoutBtrId)
        layoutView.flyTo(regenCamera.center, regenCamera.zoom)
      }
      this._layoutViewManager.add(layoutView)
    }
    // Viewport entities may already have been converted while this view was
    // missing. Creating it is the moment those AcTrViewportViews can exist.
    this.flushViewportViewRepairs()
    return layoutView
  }

  /**
   * Load entities from the specified layout if they haven't been loaded yet.
   * This ensures that when switching to a layout, all its entities are available for rendering.
   *
   * Two non-obvious invariants are enforced here:
   *
   * 1. The layout is looked up by `layoutBtrId` (the argument), not by
   *    `this._scene.activeLayout`. The active layout reference happens to
   *    match in the current `layoutSwitched` handler call site, but relying
   *    on it would silently miss layouts that are pre-loaded ahead of
   *    becoming active (e.g. background prefetch).
   * 2. The `_loadingLayouts` guard prevents re-entrance while the
   *    convert drain is still in flight. Without it,
   *    clicking the same layout tab twice in quick succession (or
   *    `layoutSwitched` firing twice during the async window) would iterate
   *    the block table record again and duplicate every entity in the
   *    layout — visible as ghosted overdraw and double the spatial-index
   *    weight.
   *
   * @param layoutBtrId Input the block table record id of the layout
   */
  private loadLayoutEntitiesIfNeeded(layoutBtrId: AcDbObjectId) {
    const release = this._sceneWork.begin('layout-load')
    try {
      this.loadLayoutEntities(layoutBtrId)
    } finally {
      // Everything this call decides to convert is already in `_convertQueue`
      // or `_numOfEntitiesToProcess`; the token only covers the collection and
      // dispatch window.
      release()
    }
  }

  /**
   * Body of {@link loadLayoutEntitiesIfNeeded}, behind its work token.
   *
   * @param layoutBtrId Input the block table record id of the layout
   */
  private loadLayoutEntities(layoutBtrId: AcDbObjectId) {
    try {
      // Prefer tryGetInstance: setActiveLayout used to call this during
      // createInstance before the singleton was assigned.
      const db =
        AcApDocManager.tryGetInstance()?.curDocument?.database ??
        this._renderer.context.database
      if (!db) {
        return
      }
      const blockTableRecord = db.tables.blockTable.getIdAt(layoutBtrId)
      if (!blockTableRecord) {
        return
      }

      const existingLayout = this._scene.layouts.get(layoutBtrId)
      if (existingLayout && existingLayout.isLoaded) {
        // Streamed layouts flip `isLoaded` from `addEntity` before scene
        // commits finish (`entityCount` still 0). Viewport views are read
        // from the block table record, so repair them even while the sheet's
        // own entities are still queued behind model space.
        this.repairViewportViewsFor(layoutBtrId)
        return
      }
      if (this._loadingLayouts.has(layoutBtrId)) {
        return
      }

      // Same repair as the isLoaded path: the layout view can exist before
      // any of its entities have been committed to the scene. Viewport
      // entities converted before `addLayout` created that view are recorded
      // in `_viewportRepairOwnerIds` and attached here.
      this.repairViewportViewsFor(layoutBtrId)

      // Model space (and any other layout pre-populated by the document
      // parser at open time) lands here without `isLoaded` ever having
      // been flipped — the initial entity stream goes through
      // `addEntity()` directly, bypassing this method. Without this
      // guard, switching back to model space from a paper layout would
      // re-iterate the full block table record and re-batch-convert
      // every entity (5759+ on real DWGs), freezing the UI for several
      // seconds AND duplicating entities (every entity ends up in the
      // layout twice, doubling the spatial-index weight and render
      // cost).
      //
      // If the layout already has entities, the parser has finished
      // loading them — flip the flag and bail. The reload path below
      // is only for layouts whose entities were never streamed in
      // (typically non-active paper-space layouts loaded on first user
      // visit).
      //
      // Note: `addEntity` now sets `isLoaded` when the open stream
      // enqueues work, so the common progressive-open race (entityCount
      // still 0 at `onAfterOpenDocument` while the convert queue is full)
      // is handled by the `isLoaded` early return above.
      if (existingLayout && existingLayout.entityCount > 0) {
        existingLayout.isLoaded = true
        return
      }

      // Ensure layout exists in scene. `addEmptyLayout` is idempotent, but
      // guarding the call avoids an unnecessary Map probe + log noise.
      if (!existingLayout) {
        this._scene.addEmptyLayout(layoutBtrId)
      }

      // Collect all entities from this layout
      const entities: AcDbEntity[] = []
      const iterator = blockTableRecord.newIterator()
      for (const entity of iterator) {
        entities.push(entity)
      }

      if (entities.length === 0) {
        // Empty layout (e.g. a freshly-created paper space tab). Mark as
        // loaded immediately so subsequent visits short-circuit.
        const layout = this._scene.layouts.get(layoutBtrId)
        if (layout) {
          layout.isLoaded = true
        }
        return
      }

      // Load entities asynchronously when progressive rendering is enabled.
      this._loadingLayouts.add(layoutBtrId)
      this._numOfEntitiesToProcess += entities.length
      const convert = async () => {
        try {
          if (this._progressiveRendering) {
            this.enqueueConvert(entities)
            await this.drainConvertQueue()
          } else {
            await this.batchConvert(entities)
          }
          const layout = this._scene.layouts.get(layoutBtrId)
          if (layout) {
            layout.isLoaded = true
          }
        } finally {
          this._loadingLayouts.delete(layoutBtrId)
        }
      }
      void convert()
    } catch (error) {
      log.error('[AcTrView2d] Error loading layout entities:', error)
    }
  }

  /**
   * Show or hide stats component
   * @param show If it is true, show stats component. Otherwise, hide stats component.
   * Default value is false.
   */
  private toggleStatsVisibility(stats: Stats, show?: boolean) {
    if (show) {
      stats.dom.style.display = 'block' // Show the stats
    } else {
      stats.dom.style.display = 'none' // Hide the stats
    }
  }

  private toLayerInfo(layer: AcDbLayerTableRecord) {
    return {
      name: layer.name,
      isFrozen: layer.isFrozen,
      isOff: layer.isOff,
      color: layer.color
    }
  }

  private resolveLayerInfo(layerName: string) {
    const layer =
      AcApDocManager.instance.curDocument.database.tables.layerTable.getAt(
        layerName
      )
    return layer ? this.toLayerInfo(layer) : undefined
  }

  /**
   * Converts entities on the given layer that were skipped while the layer was
   * off/frozen and therefore are not yet present in the scene.
   */
  private async convertMissingEntitiesOnLayer(layerName: string) {
    if (this._convertingLayers.has(layerName)) {
      return
    }
    this._convertingLayers.add(layerName)
    try {
      const db = AcApDocManager.instance.curDocument.database
      const blockTableRecord = db.tables.blockTable.getIdAt(
        this.activeLayoutBtrId
      )
      if (!blockTableRecord) {
        return
      }

      const pending = this._entityDisplay.collectMissingEntitiesOnLayer(
        layerName,
        blockTableRecord,
        objectId => this.hasEntity(objectId)
      )
      if (pending.length === 0) {
        return
      }

      this._numOfEntitiesToProcess += pending.length
      await this.batchConvert(pending)
    } finally {
      this._convertingLayers.delete(layerName)
    }
  }

  private drawEntity(entity: AcDbEntity, delay?: boolean) {
    const threeEntity = entity.worldDraw(
      this._renderer,
      delay
    ) as AcTrEntity | null
    // The data-model flattens text extrusion into a 2D plan-view rotation, so a
    // text authored in a tilted 3D plane loses its tilt before reaching the
    // renderer. Hand the source normal (and reading direction / OCS rotation) to
    // the display object so it can restore the true 3D orientation. Bound to the
    // concrete AcTrMText type (not a duck-typed structural cast) so the method
    // signature is compile-checked against the real class and cannot silently
    // drift; TEXT and MTEXT both render through AcTrMText.
    if (
      threeEntity instanceof AcTrMText &&
      (entity instanceof AcDbText || entity instanceof AcDbMText)
    ) {
      threeEntity.setWorldOrientation(
        entity.normal,
        entity.rotation,
        entity instanceof AcDbMText ? entity.direction : undefined
      )
    }
    return threeEntity
  }

  /**
   * Starts loading fonts referenced by the drawing text style table.
   *
   * Call when conversion stage `STYLE` ends so the download overlaps later
   * parse stages and linework convert. Does not block the caller — glyph
   * finalize awaits {@link awaitTextStyleFontsReady} (and the open-start
   * preset gate) instead.
   *
   * Drawing-independent preset faces are loaded separately via
   * {@link AcApDocManager.ensurePresetFontsForOpen} at open start.
   *
   * @param database - Database whose text style table has just been filled.
   */
  startTextStyleFontPreload(database: AcDbDatabase): void {
    const epoch = this._convertEpoch
    if (
      this._textStyleFontPreloadEpoch === epoch &&
      this._textStyleFontPreloadPromise
    ) {
      return
    }
    this._textStyleFontPreloadEpoch = epoch
    // Worker mode: do not parse STYLE faces on the main thread (would dual-
    // parse mesh with workers). Each worker draw awaits its own content/style
    // faces via awaitFontsBeforeDraw. Preset fallbacks are gated separately
    // by ensurePresetFontsForOpen (scope: all).
    //
    // Main mode: gate deferred glyph jobs on style-table faces only. Unused
    // preset faces were already started at open — do not re-request here.
    const styleFonts = collectTextStyleFontNames(database)
    const fallbackFonts = FontManager.instance.getFontsToLoad()
    const firstDefault = [...FontManager.instance.defaultFonts][0]
    const plan = planTextStyleFontPreload(styleFonts, fallbackFonts, {
      firstDefaultFont: firstDefault
    })
    const mtextRenderer = AcTrMTextRenderer.getInstance()
    const parseSite =
      mtextRenderer.getRenderMode() === 'worker' ? 'worker' : 'main'
    const singleton = AcApDocManager as unknown as {
      _instance?: AcApDocManager
    }
    const preset = singleton._instance?.lastPresetFontsForOpen?.length
      ? [...singleton._instance.lastPresetFontsForOpen]
      : [...fallbackFonts]
    this._fontPreloadDiag = {
      critical: [...plan.critical],
      workerWarm: [],
      background: [],
      preset,
      workerSkipped: 0,
      parseSite
    }
    if (parseSite === 'worker') {
      this._textStyleFontPreloadPromise = Promise.resolve()
      return
    }

    // Same deadline as AcApDocManager.installFontFileLoadTimeout.
    const preloadTimeoutMs = 30_000
    if (plan.critical.length === 0) {
      this._textStyleFontPreloadPromise = Promise.resolve()
      return
    }
    const preload = FontManager.instance.requestFonts(plan.critical)
    this._textStyleFontPreloadPromise = new Promise<void>(resolve => {
      const timer = setTimeout(() => {
        // Glyph draw still falls back via FontManager defaults / '?'.
        resolve()
      }, preloadTimeoutMs)
      preload.then(
        () => {
          clearTimeout(timer)
          resolve()
        },
        () => {
          clearTimeout(timer)
          resolve()
        }
      )
    })
  }

  /**
   * Waits until {@link startTextStyleFontPreload} has finished (or starts a
   * fallback preload from this view's bound draw database if STYLE was missed).
   */
  async awaitTextStyleFontsReady(): Promise<void> {
    if (!this._textStyleFontPreloadPromise) {
      // Prefer the database bound to this canvas — not curDocument — so
      // split-view / multi-session opens preload the correct style table.
      const db = this._renderer.context.database
      if (db) {
        this.startTextStyleFontPreload(db)
      } else {
        return
      }
    }
    await this._textStyleFontPreloadPromise
  }

  /**
   * Finishes geometry for a converted entity.
   *
   * Glyph entities, complex-linetype lines, and block groups use
   * {@link AcTrEntity.asyncDraw} so {@link FontManager.awaitFontsBeforeDraw}
   * can wait for fonts without relying on a full-scene regen. Other entities
   * keep the sync finalize path.
   */
  private async finishEntityGeometry(
    threeEntity: AcTrEntity,
    _progressive: boolean
  ) {
    const t0 = performance.now()
    try {
      const isGroup = threeEntity instanceof AcTrGroup
      const groupPending =
        isGroup && this.groupHasPendingGlyphGeometry(threeEntity)
      const needsGlyphDraw =
        groupPending ||
        hasPendingComplexLineTypeGlyphs(threeEntity) ||
        (threeEntity instanceof AcTrGlyphEntity &&
          !threeEntity.hasDrawableGeometry())

      if (needsGlyphDraw) {
        await this.ensureDeferredFontsReady()
      }

      const noteGlyphCounts = () => {
        this._convertPhaseMs.glyphEntityCount++
        if (threeEntity instanceof AcTrMText) {
          this._convertPhaseMs.mtextCount++
        } else if (threeEntity instanceof AcTrShape) {
          this._convertPhaseMs.shapeCount++
        }
      }

      if (isGroup) {
        // Linework-only INSERTs (no empty glyph shells) skip asyncDraw; spatial
        // boxes are refreshed by syncGroupSpatialBoundsForIndexing after commit.
        if (!groupPending) {
          return
        }
        noteGlyphCounts()
        const td = performance.now()
        await threeEntity.asyncDraw()
        this._convertPhaseMs.finishGeometryAsyncDraw += performance.now() - td
        return
      }
      // Complex TEXT/SHAPE linetypes attach stroke children immediately while
      // glyph shells still need asyncDraw — do not treat stroke children as done.
      if (hasPendingComplexLineTypeGlyphs(threeEntity)) {
        noteGlyphCounts()
        const td = performance.now()
        await threeEntity.asyncDraw()
        this._convertPhaseMs.finishGeometryAsyncDraw += performance.now() - td
        return
      }
      if (threeEntity.hasDrawableGeometry()) {
        return
      }
      noteGlyphCounts()
      const td = performance.now()
      await threeEntity.asyncDraw()
      this._convertPhaseMs.finishGeometryAsyncDraw += performance.now() - td
    } finally {
      this._convertPhaseMs.finishGeometry += performance.now() - t0
    }
  }

  private needsDeferredFontGeometry(threeEntity: AcTrEntity): boolean {
    if (threeEntity instanceof AcTrGlyphEntity) {
      return !threeEntity.hasDrawableGeometry()
    }
    // Only defer INSERTs that still have empty glyph shells. Linework-only
    // blocks should commit on the convert path and not occupy the geometry pool.
    if (threeEntity instanceof AcTrGroup) {
      return this.groupHasPendingGlyphGeometry(threeEntity)
    }
    return hasPendingComplexLineTypeGlyphs(threeEntity)
  }

  private clearFontLoadedRedrawTimer() {
    if (this._fontLoadedRedrawTimer != null) {
      clearTimeout(this._fontLoadedRedrawTimer)
      this._fontLoadedRedrawTimer = null
    }
  }

  /**
   * Coalesces a live `LTSCALE`/`CELTSCALE` change into one full regen. The
   * renderer's `ltscale`/`celtscale` are already updated by the caller; regen
   * disposes the cached linetype materials (via `clear` -> `renderer.dispose`)
   * and reconverts entities so they rebuild against the new scale.
   */
  private scheduleLinetypeScaleRegen() {
    if (this._linetypeScaleRegenTimer != null) {
      clearTimeout(this._linetypeScaleRegenTimer)
    }
    this._linetypeScaleRegenTimer = setTimeout(() => {
      this._linetypeScaleRegenTimer = null
      AcApDocManager.instance.regen()
    }, 50)
  }

  /**
   * Coalesces late font-load notifications into one glyph rebuild pass.
   */
  private scheduleGlyphRedrawAfterFontLoad(fontName?: string) {
    this.clearFontLoadedRedrawTimer()
    const epoch = this._convertEpoch
    this._fontLoadedRedrawTimer = setTimeout(() => {
      this._fontLoadedRedrawTimer = null
      if (epoch !== this._convertEpoch) {
        return
      }
      void this.redrawGlyphEntitiesAfterFontLoad(epoch, fontName)
    }, 50)
  }

  /**
   * Rebuilds text after a late {@link FontManager.events.fontLoaded}.
   *
   * Live {@link AcTrGlyphEntity} shells (rare: mid-convert / not yet batched)
   * are re-drawn in place. Committed text is already flattened into batches and
   * disposed. A database regen does not rebuild those batches — `entityAppended`
   * skips ids the view already has — but it does replay open-file CONVERSION
   * progress. That replay is skipped while the open has just gone idle
   * ({@link shouldRegenDatabaseAfterFontLoad}); a face that arrives later can
   * still regen.
   */
  private async redrawGlyphEntitiesAfterFontLoad(
    epoch: number,
    fontName?: string
  ) {
    if (epoch !== this._convertEpoch) {
      return
    }
    // Drop overlapping redraws from a rapid fontLoaded burst.
    const redrawEpoch = ++this._fontLoadedRedrawEpoch
    const glyphs: AcTrGlyphEntity[] = []
    for (const layout of this._scene.layouts.values()) {
      layout.layers.forEach(layer => {
        layer.internalObject.traverse(obj => {
          if (obj instanceof AcTrGlyphEntity) {
            glyphs.push(obj)
          }
        })
      })
    }
    for (const glyph of glyphs) {
      if (
        epoch !== this._convertEpoch ||
        redrawEpoch !== this._fontLoadedRedrawEpoch
      ) {
        return
      }
      await glyph.asyncDraw()
    }
    if (glyphs.length > 0) {
      if (epoch === this._convertEpoch) {
        this._isDirty = true
      }
      return
    }

    // Default/symbol preset faces are requested in the background under lazy
    // loading (mtext-renderer awaitFontsBeforeDraw only waits on content/style
    // fonts). Regenerating for every default face load would thrash after open;
    // style fonts that finish late still take the regen path below.
    if (fontName) {
      const defaults = FontManager.instance.defaultFonts
      const normalized = fontName.toLowerCase()
      if (
        defaults.has(fontName) ||
        defaults.has(normalized) ||
        [...defaults].some(name => name.toLowerCase() === normalized)
      ) {
        return
      }
    }

    if (
      epoch !== this._convertEpoch ||
      redrawEpoch !== this._fontLoadedRedrawEpoch
    ) {
      return
    }

    // Font load before the first convert idle (empty scene, ENTITY stream not
    // started yet). Glyph jobs await that font. regen() here replays the
    // in-flight database: measured as thousands of duplicate convert claims
    // and a ~1GB heap spike at the start of open.
    if (this._entityProcessingIdleAt <= 0) {
      return
    }

    const msSinceIdle = performance.now() - this._entityProcessingIdleAt
    // Open-time text awaits its fonts, then this debounced callback runs.
    // Regen here only flashes the loading spinner again after
    // "Rendering drawing ..." has already hidden (progressive rendering on).
    if (
      !shouldRegenDatabaseAfterFontLoad(
        this.isProcessingEntities,
        0,
        msSinceIdle
      )
    ) {
      return
    }

    const db = AcApDocManager.instance?.curDocument?.database
    if (!db) {
      return
    }
    db.regen()
  }

  private groupHasPendingGlyphGeometry(group: AcTrGroup): boolean {
    // Prefer O(block-def shells). A full THREE.traverse over a mega-block
    // (100k+ flattened mesh leaves) was dominating scene-convert wall time.
    for (const entity of group.getSourceEntities()) {
      if (entity instanceof AcTrGlyphEntity && !entity.hasDrawableGeometry()) {
        return true
      }
    }
    return AcTrView2d.directChildrenHavePendingGlyphs(group)
  }

  /**
   * Walks only {@link AcTrEntity} containers for empty glyph shells.
   *
   * Skips raw mesh/line leaves under a flattened {@link AcTrGroup} so checking
   * a whole-floor INSERT is O(glyph shells), not O(all drawable leaves).
   */
  private static directChildrenHavePendingGlyphs(
    root: THREE.Object3D
  ): boolean {
    const children = root.children
    for (let i = 0; i < children.length; i++) {
      const child = children[i]
      if (child instanceof AcTrGlyphEntity) {
        if (!child.hasDrawableGeometry()) {
          return true
        }
        continue
      }
      if (child instanceof AcTrGroup) {
        for (const entity of child.getSourceEntities()) {
          if (
            entity instanceof AcTrGlyphEntity &&
            !entity.hasDrawableGeometry()
          ) {
            return true
          }
        }
        if (AcTrView2d.directChildrenHavePendingGlyphs(child)) {
          return true
        }
        continue
      }
      if (child instanceof AcTrEntity) {
        // Nested non-group entity that may still host deferred glyph children.
        if (AcTrView2d.directChildrenHavePendingGlyphs(child)) {
          return true
        }
      }
    }
    return false
  }

  /**
   * Runs glyph/group geometry finalize off the main convert loop so other
   * entities keep converting while fonts download.
   *
   * Jobs are queued with bounded concurrency — unbounded parallel
   * `asyncDraw` on large INSERT/text drawings can freeze the main thread
   * during the "Rendering drawing ..." stage.
   */
  private enqueueDeferredGeometry(
    run: () => Promise<void>,
    epoch: number,
    kind: 'group' | 'glyph' = 'group'
  ): void {
    if (epoch !== this._convertEpoch) {
      return
    }
    this._pendingGeometryJobs++
    if (kind === 'group') {
      this._deferredGroupJobs++
    } else {
      this._deferredGlyphJobs++
    }
    this._deferredGeometryQueue.push({
      run,
      epoch,
      kind,
      enqueuedAt: performance.now()
    })
    if (this._holdDeferredGeometry) {
      // Jobs wait for the read to end, but their fonts need not.
      void this.ensureDeferredFontsReady()
      return
    }
    this.pumpDeferredGeometryQueue()
  }

  /** Decrements the per-kind deferred job counter (never below zero). */
  private releaseDeferredJobKind(kind: 'group' | 'glyph') {
    if (kind === 'group') {
      this._deferredGroupJobs = Math.max(0, this._deferredGroupJobs - 1)
    } else {
      this._deferredGlyphJobs = Math.max(0, this._deferredGlyphJobs - 1)
    }
  }

  /**
   * Starts queued deferred geometry jobs up to the configured concurrency
   * ({@link AcTrLatencyExperimentOptions.deferredGeometryConcurrency}).
   */
  private pumpDeferredGeometryQueue(): void {
    if (this._deferredGeometryQueue.length === 0) {
      this._deferredPumpBudgetStart = 0
      return
    }
    if (this._holdDeferredGeometry) {
      return
    }
    // Partial view mocks (unit tests) may skip the latency-experiment field.
    const concurrency =
      this._latencyExperiment?.deferredGeometryConcurrency ??
      DEFAULT_LATENCY_EXPERIMENT.deferredGeometryConcurrency
    while (
      this._deferredGeometryActive < concurrency &&
      this._deferredGeometryQueue.length > 0
    ) {
      if (this.shouldYieldDeferredGeometryPump()) return
      const job = this._deferredGeometryQueue.shift()!
      if (job.epoch !== this._convertEpoch) {
        this._pendingGeometryJobs = Math.max(0, this._pendingGeometryJobs - 1)
        this.releaseDeferredJobKind(job.kind)
        continue
      }

      this._convertPhaseMs.finishGeometryQueueWait +=
        performance.now() - job.enqueuedAt
      this._deferredGeometryActive++
      void job
        .run()
        .then(() => {
          // Progressive: dirty every glyph (animate throttles paints).
          // Interactive non-progressive: same, under a longer open-paint
          // interval so "Rendering drawing ..." still shows progress.
          // Headless non-progressive: skip — the pool-drain dirty below
          // queues the single frame export/scripts need.
          if (
            job.epoch === this._convertEpoch &&
            (this._progressiveRendering || this._cooperativeYield)
          ) {
            this._isDirty = true
          }
        })
        .catch(error => {
          if (job.epoch === this._convertEpoch) {
            this._entityGeometryFailureCount++
          }
          log.error('[AcTrView2d] Deferred entity geometry failed:', error)
        })
        .finally(() => {
          this._deferredGeometryActive = Math.max(
            0,
            this._deferredGeometryActive - 1
          )
          if (job.epoch === this._convertEpoch) {
            this._pendingGeometryJobs = Math.max(
              0,
              this._pendingGeometryJobs - 1
            )
            this.releaseDeferredJobKind(job.kind)
            if (this._pendingGeometryJobs === 0) {
              this._isDirty = true
              // Last deferred job of the burst: settled enough to reclaim
              // batches the wave emptied.
              this.scheduleSharedBatchSweep()
            }
            this.stampEntityProcessingIdle()
          }
          this.pumpDeferredGeometryQueue()
        })
    }
  }

  /**
   * True when the running deferred burst has to hand the rest of the queue to
   * a fresh macrotask. Arms the timer before returning, so the burst always
   * resumes even if the caller only stops pumping.
   */
  private shouldYieldDeferredGeometryPump(): boolean {
    if (!this._cooperativeYield) return false
    // Partial view mocks (unit tests) may skip the latency-experiment field.
    const experiment = this._latencyExperiment ?? DEFAULT_LATENCY_EXPERIMENT
    if (!experiment.deferGeometryCooperativeYield) return false
    const now = performance.now()
    if (this._deferredPumpBudgetStart === 0) {
      this._deferredPumpBudgetStart = now
      return false
    }
    if (
      this._deferredPumpTimer === null &&
      now - this._deferredPumpBudgetStart >=
        experiment.deferredGeometryYieldBudgetMs
    ) {
      this._deferredPumpTimer = setTimeout(() => {
        this._deferredPumpTimer = null
        this._deferredPumpBudgetStart = performance.now()
        this.pumpDeferredGeometryQueue()
      }, 0)
    }
    return this._deferredPumpTimer !== null
  }

  /** Drops queued deferred geometry and resets counters for a new epoch. */
  private resetDeferredGeometryQueue(): void {
    this._deferredGeometryQueue.length = 0
    if (this._deferredPumpTimer !== null) {
      clearTimeout(this._deferredPumpTimer)
      this._deferredPumpTimer = null
    }
    this._deferredPumpBudgetStart = 0
    // Keep `_deferredGeometryActive`: in-flight runners still own concurrency
    // slots until their `finally` runs. Zeroing here lets pump over-schedule
    // when those completions decrement the counter afterward.
    this._pendingGeometryJobs = 0
    this._deferredGroupJobs = 0
    this._deferredGlyphJobs = 0
    // Abort/clear/session swap drop the queue; also clear the hold so a
    // missed DocManager release cannot leave later jobs stuck forever.
    this._holdDeferredGeometry = false
    this._textStyleFontPreloadPromise = null
    this._textStyleFontPreloadEpoch = -1
    this._deferredFontsReady = null
    this._fontPreloadDiag = null
  }

  /**
   * Waits until side-pool glyph/group jobs for the current convert epoch finish.
   * Used by entity updates that must highlight after text is in the scene.
   */
  private async waitUntilDeferredGeometryIdle(): Promise<void> {
    const epoch = this._convertEpoch
    while (epoch === this._convertEpoch && this._pendingGeometryJobs > 0) {
      await new Promise<void>(resolve => setTimeout(resolve, 0))
    }
  }

  /**
   * Adds an {@link AcTrViewportView} for a real paper-space viewport.
   *
   * When the layout view does not exist yet, the owner id is remembered and
   * {@link flushViewportViewRepairs} creates the view once the layout view
   * does. Adding twice for the same viewport id replaces the previous view.
   *
   * @param entity - Viewport entity, already past the default-viewport filter
   *   at the caller's discretion. Checked again here.
   */
  private attachViewportView(entity: AcDbViewport) {
    if (AcTrViewportView.isDefaultPaperSpaceViewport(entity)) return
    const ownerId = entity.ownerId
    const layoutView = ownerId
      ? this._layoutViewManager.getAt(ownerId)
      : undefined
    if (!layoutView) {
      if (ownerId) this._viewportRepairOwnerIds.add(ownerId)
      return
    }
    layoutView.addViewport(
      new AcTrViewportView(
        layoutView,
        this.toGiViewportWithFrozenLayers(entity),
        this._renderer
      )
    )
    this._isDirty = true
  }

  /**
   * Walks the given block table record once and creates one
   * `AcTrViewportView` for every real `AcDbViewport` entity it finds
   * (skipping the default paper-space viewport that is filtered
   * everywhere else by `AcTrViewportView.isDefaultPaperSpaceViewport`).
   *
   * This is the recovery pass for paper-space layouts whose viewport
   * entities reached `batchConvert` before the `AcTrLayoutView` was
   * created — those entities were drawn and added to the scene, but
   * the viewport-view creation step silently no-oped (lookup returned
   * undefined). Without this recovery, paper-space viewports would not
   * get scissors and the layout would render incorrectly. See the
   * call site in `loadLayoutEntitiesIfNeeded` for the full context.
   *
   * Cheap operation: only AcDbViewport entities are inspected; for a
   * typical sheet that's a handful of entities even on 5000-entity
   * paper layouts.
   */
  private ensureViewportViews(
    blockTableRecord: AcDbBlockTableRecord,
    layoutView: AcTrLayoutView
  ) {
    const iterator = blockTableRecord.newIterator()
    for (const entity of iterator) {
      if (!(entity instanceof AcDbViewport)) continue
      if (AcTrViewportView.isDefaultPaperSpaceViewport(entity)) continue
      const viewportView = new AcTrViewportView(
        layoutView,
        this.toGiViewportWithFrozenLayers(entity),
        this._renderer
      )
      layoutView.addViewport(viewportView)
    }
  }

  /**
   * Builds an {@link AcGiViewport} and ensures VPLAYER frozen layers are
   * present as resolved names. Older data-model builds read group 331 into
   * {@link AcDbViewport.frozenLayerIds} but omit them from `toGiViewport()`.
   */
  private toGiViewportWithFrozenLayers(entity: AcDbViewport): AcGiViewport {
    const gi = entity.toGiViewport() as AcGiViewport & {
      frozenLayers?: string[]
      frozenLayerIds?: string[]
    }
    if (gi.frozenLayers && gi.frozenLayers.length > 0) {
      return gi
    }
    const ids = entity.frozenLayerIds
    if (!ids?.length) return gi

    const names: string[] = []
    const layerTable = entity.database?.tables.layerTable
    if (layerTable) {
      for (const id of ids) {
        const layer = layerTable.getIdAt(id)
        if (layer) names.push(layer.name)
      }
    }
    gi.frozenLayerIds = [...ids]
    gi.frozenLayers = names
    return gi
  }

  /**
   * Converts the specified database entities to three entities
   * @param entities - The database entities
   * @returns The converted three entities
   */
  private async batchConvert(
    entities: AcDbEntity[],
    options: { forExport?: boolean } = {}
  ) {
    const epoch = this._convertEpoch
    // Fallback: if STYLE-stage preload never started (e.g. non-conversion open
    // paths), kick it off without blocking linework convert. Glyph finalize
    // awaits the promise via {@link awaitTextStyleFontsReady}.
    if (!options.forExport && !this._textStyleFontPreloadPromise) {
      const db = this._renderer.context.database
      if (db) {
        this.startTextStyleFontPreload(db)
      }
    }
    const progressive = this._progressiveRendering && !options.forExport
    // Time-budgeted yields keep the UI (and optional progressive paints) alive
    // during large open chunks. Count-based yields alone stall on expensive
    // INSERT / hatch batches. Prefer setTimeout(0) over rAF: waiting a full
    // frame per yield inflated total open wall time without improving
    // first-paint much.
    //
    // Always yield for interactive opens — not only when progressiveRendering
    // is on. Otherwise a long sync convert blocks the main thread, the
    // progress overlay cannot poll `isProcessingEntities`, and Chromium may
    // treat the tab as hung ("Page Unresponsive" / kill) at the
    // "Rendering drawing ..." stage. Mid-open WebGL paints are gated by
    // `progressive` / markProgressiveDirty, or markInteractiveOpenDirty
    // when cooperative yields are on.
    //
    // Headless export sets cooperativeYield=false (or forExport) so convert
    // does not pay for setTimeout yields the CLI never needs.
    const yieldBudgetMs = progressive
      ? this._latencyExperiment.progressiveOpenYieldBudgetMs
      : this._latencyExperiment.openConvertYieldBudgetMs
    const yieldGate =
      options.forExport || !this._cooperativeYield
        ? undefined
        : new AcCmUiYieldGate(yieldBudgetMs)
    const yieldToEventLoop = () =>
      new Promise<void>(resolve => setTimeout(resolve, 0))
    for (let i = 0; i < entities.length; ++i) {
      const entity = entities[i]
      try {
        // Document was cleared / replaced while this batch was draining.
        if (epoch !== this._convertEpoch) {
          continue
        }
        // Skip the default paper-space viewport (`*Paper_Space`) entirely:
        // it is an AutoCAD-internal viewport that exists in every paper
        // layout and must not be drawn (would render a giant rectangle in
        // the paper coordinate system), nor added to the spatial index
        // (would stretch the layout's bounding box and break
        // zoomToFitDrawing), nor turned into an AcTrViewportView (would
        // setScissor over most of the canvas and squeeze the real user
        // viewports into a corner). See
        // `AcTrViewportView.isDefaultPaperSpaceViewport` for the criterion
        // and the rationale (legacy `number === 1` is unreliable across
        // parsers).
        if (
          entity instanceof AcDbViewport &&
          AcTrViewportView.isDefaultPaperSpaceViewport(entity)
        ) {
          continue
        }

        const shouldConvert =
          options.forExport || this._convertInvisibleLayers
            ? this._entityDisplay.shouldConvertForExport(entity)
            : this._entityDisplay.shouldConvert(entity)
        if (!shouldConvert) {
          continue
        }

        // Open and export can both observe the same id: the open drain claims
        // it before deferred glyph commit calls addEntity, and export convert
        // used to ignore that claim (`forExport`) and expand the block again.
        // Claim as soon as convert starts so a later pass skips it. Skipping
        // a claimed id is safe for export — off/frozen entities are not
        // claimed when open skipped them, so they still convert here.
        const objectId = String(entity.objectId ?? '')
        let convertGen = 0
        if (
          objectId &&
          (this.hasEntity(objectId) ||
            this._claimedConvertObjectIds.has(objectId))
        ) {
          // The border may already be in the scene from a pass that ran
          // before the layout view existed. Still attach the viewport
          // view; a second border is not drawn because we continue below.
          if (entity instanceof AcDbViewport) {
            this.attachViewportView(entity)
          }
          continue
        }
        if (objectId) {
          // Drop ids erased while they were still queued: releasing the claim in
          // removeEntity is not enough because a subsequent pass would re-claim
          // the id (the database object is gone but the queued reference is
          // not) and append ghost geometry for it.
          if (this._erasedConvertObjectIds.has(objectId)) {
            continue
          }
          this._claimedConvertObjectIds.add(objectId)
          convertGen = this._entityConvertGeneration.get(objectId) ?? 0
          if (this._convertDebugHook) {
            await this.runConvertDebugHook('claimed', objectId)
            // An ERASE / MOVE / document swap may have landed while the test
            // thread was paused between claim and geometry.
            if (
              !this.isConvertCurrent(
                entity,
                objectId,
                convertGen,
                epoch,
                'claimed'
              )
            ) {
              this._claimedConvertObjectIds.delete(objectId)
              continue
            }
          }
        }

        // Fast path: entities that declare a single batchable primitive append
        // directly into batches, skipping temporary drawable allocate → clone → dispose.
        const directMeta = tryBuildDirectEntityMeta(entity, this._renderer)
        if (directMeta) {
          let added = false
          let superseded = false
          try {
            if (objectId && this._convertDebugHook) {
              await this.runConvertDebugHook('beforeCommit', objectId)
            }
            if (
              !this.isConvertCurrent(
                entity,
                objectId,
                convertGen,
                epoch,
                'commit'
              )
            ) {
              superseded = true
            } else {
              added = this._scene.addDirectEntity(
                directMeta,
                shouldExtendBboxForDirectEntity(entity)
              )
              if (added) {
                this.applySessionHiddenObjectState(entity.objectId)
                if (progressive) {
                  this.markProgressiveDirty()
                  this._progressiveOpenFit.afterGeometryBatch(
                    () => this.getDrawingExtents(),
                    i
                  )
                } else {
                  this.markInteractiveOpenDirty()
                }
              }
            }
          } finally {
            directMeta.geometry.dispose()
          }
          if (superseded || added) {
            continue
          }
          // Append refused (e.g. invisible) — fall through to the legacy path.
        }

        // Sync-construct the entity shell. Glyph geometry is finished via
        // asyncDraw (awaits fonts when awaitFontsBeforeDraw is on). Text/group
        // finalize runs in a side pool so linework convert is not blocked.
        const threeEntity: AcTrEntity | null = this.drawEntity(entity, false)
        // Viewports may produce no border geometry (e.g. on a no-plot layer) while
        // still needing an AcTrViewportView for model content below.
        if (!threeEntity && !(entity instanceof AcDbViewport)) {
          // Release the claim so a later export pass can retry; otherwise
          // `forExport` claim checks would skip this id forever.
          if (objectId) {
            this._claimedConvertObjectIds.delete(objectId)
          }
          continue
        }

        // INSERT whose block table record is not registered yet (LibreDWG used
        // to append paper-space entities before later BLOCK_RECORD entries).
        // Committing the empty group as a null batch placeholder permanently
        // hides the title block; release the claim so a later pass can retry.
        if (
          entity instanceof AcDbBlockReference &&
          !entity.drawableBlockTableRecord
        ) {
          threeEntity?.dispose()
          if (objectId) {
            this._claimedConvertObjectIds.delete(objectId)
          }
          continue
        }

        if (threeEntity) {
          threeEntity.objectId = entity.objectId
          threeEntity.ownerId = entity.ownerId
          threeEntity.layerName = entity.layer
          threeEntity.visible = entity.visibility !== false
          if (
            threeEntity instanceof AcTrGroup &&
            (threeEntity as AcTrGroup).isOnTheSameLayer
          ) {
            // Layer-0 inheritance must run AFTER finishEntityGeometry so TEXT/
            // MTEXT glyph materials exist. Remapping earlier (before asyncDraw)
            // leaves GM/GB-style labels as ACI-7 white while the block frame
            // remaps correctly (GAS-Meter / GAS-Box, A517B / A517E).
            threeEntity.userData.insertLayerName = threeEntity.layerName
          }
          const isMultiLayerGroup =
            threeEntity instanceof AcTrGroup &&
            !(threeEntity as AcTrGroup).isOnTheSameLayer
          const deferGeometry =
            !options.forExport && this.needsDeferredFontGeometry(threeEntity)

          // Text-bearing INSERT: commit its linework now and only its text
          // after fonts, instead of holding the whole block back.
          const deferredText =
            deferGeometry && threeEntity instanceof AcTrGroup
              ? await this.commitGroupLineworkFirst(
                  threeEntity,
                  progressive,
                  epoch,
                  convertGen
                )
              : null
          if (
            !deferredText &&
            deferGeometry &&
            threeEntity instanceof AcTrGroup
          ) {
            this._convertPhaseMs.insertsDeferredWhole++
          }
          if (deferredText) {
            this.enqueueDeferredGeometry(deferredText, epoch, 'group')
          } else if (isMultiLayerGroup) {
            if (deferGeometry) {
              this.enqueueDeferredGeometry(
                () =>
                  this.handleGroup(
                    threeEntity as AcTrGroup,
                    progressive,
                    epoch,
                    convertGen,
                    entity
                  ),
                epoch,
                'group'
              )
            } else {
              await this.handleGroup(
                threeEntity as AcTrGroup,
                progressive,
                epoch,
                convertGen,
                entity
              )
            }
          } else {
            const isExtendBbox = !(
              entity instanceof AcDbRay || entity instanceof AcDbXline
            )
            const commitEntity = async () => {
              await this.finishEntityGeometry(threeEntity, progressive)
              if (this._convertDebugHook && objectId) {
                await this.runConvertDebugHook('beforeCommit', objectId)
              }
              if (
                !this.isConvertCurrent(
                  entity,
                  objectId,
                  convertGen,
                  epoch,
                  'commit'
                )
              ) {
                threeEntity.dispose()
                return
              }
              if (threeEntity instanceof AcTrGroup) {
                this.syncGroupSpatialBoundsForIndexing(threeEntity)
                if ((threeEntity as AcTrGroup).isOnTheSameLayer) {
                  this._inheritedLayerMaterialMapper.remap(
                    (threeEntity as AcTrGroup).children,
                    '0',
                    threeEntity.layerName
                  )
                }
              }
              const tAdd = performance.now()
              this._scene.addEntity(threeEntity, isExtendBbox)
              this._convertPhaseMs.addEntity += performance.now() - tAdd
              this.applySessionHiddenObjectState(entity.objectId)
              // Release memory occupied by this entity
              threeEntity.dispose()
              if (progressive) {
                this.markProgressiveDirty()
                this._progressiveOpenFit.afterGeometryBatch(
                  () => this.getDrawingExtents(),
                  i
                )
              } else {
                this.markInteractiveOpenDirty()
              }
            }
            if (deferGeometry) {
              this.enqueueDeferredGeometry(
                commitEntity,
                epoch,
                threeEntity instanceof AcTrGroup ? 'group' : 'glyph'
              )
            } else {
              await commitEntity()
            }
          }
        }

        if (epoch !== this._convertEpoch) {
          continue
        }

        if (entity instanceof AcDbViewport) {
          // Default paper-space viewport was already filtered out at the
          // top of the loop, so anything that reaches here is a real
          // user-created viewport. The redundant check below is kept as
          // a defensive guard in case a future refactor reorders the
          // early-skip — it costs ~nothing and prevents a regression.
          this.attachViewportView(entity)
        } else if (entity instanceof AcDbRasterImage) {
          // Only track images whose pixel data is still unresolved.
          const fileName = entity.imageFileName
          if (fileName && !entity.image) {
            this._missedImages.set(entity.objectId, fileName)
          } else if (entity.image) {
            this._missedImages.delete(entity.objectId)
          }
        }
      } catch (error) {
        if (epoch === this._convertEpoch) {
          this._entityGeometryFailureCount++
        }
        const failedId = String(entity.objectId ?? '')
        if (failedId) {
          this._claimedConvertObjectIds.delete(failedId)
        }
        log.error(
          `[AcTrView2d] Failed to convert entity ${entity.objectId} (${entity.type}):`,
          error
        )
      } finally {
        // Counter was reset in clear() when the epoch advanced; do not
        // decrease again or isProcessingEntities can go negative/warn.
        if (epoch === this._convertEpoch) {
          this.decreaseNumOfEntitiesToProcess()
        }
      }

      if (epoch !== this._convertEpoch) {
        continue
      }

      if (progressive) {
        // Prefer input-aware yields so pan/zoom are not starved after the
        // overlay is gone; paint throttling stays in markProgressiveDirty.
        await this.progressiveYieldForInput(yieldGate, yieldToEventLoop)
      } else if (yieldGate) {
        const didYield = await yieldGate.maybeYield(yieldToEventLoop)
        if (didYield) {
          this._progressiveYieldCount++
        }
      }
    }
  }

  /**
   * Rebuilds block-reference child boxes and aligns aggregate {@link AcTrGroup.wcsBbox}
   * with their union before spatial-index registration.
   */
  private syncGroupSpatialBoundsForIndexing(group: AcTrGroup) {
    const lazy = group.peekLazyChildBoxes()
    if (lazy && lazy.boxes.length > 0) {
      const userData = group.userData as {
        lazySpatialChildren?: AcTrLazySpatialChildren
      }
      userData.lazySpatialChildren = lazy
      return
    }
    group.refreshWcsChildBoxesFromChildren()
    if (group.wcsChildBoxes.length === 0) {
      return
    }

    const childBoxes: AcEdSpatialQueryResultItem[] = group.wcsChildBoxes.map(
      box => ({
        minX: box.minX,
        minY: box.minY,
        maxX: box.maxX,
        maxY: box.maxY,
        id: box.id
      })
    )
    group.wcsBbox = unionGroupWcsChildBoxes(group)

    const userData = group.userData as {
      spatialIndexChildBoxes?: AcEdSpatialQueryResultItem[]
    }
    userData.spatialIndexChildBoxes = childBoxes
  }

  private async handleGroup(
    group: AcTrGroup,
    progressive: boolean,
    epoch: number = this._convertEpoch,
    convertGen: number = 0,
    sourceEntity?: AcDbEntity
  ) {
    const t0 = performance.now()
    try {
      const tGeo = performance.now()
      await this.finishEntityGeometry(group, progressive)
      // `finishEntityGeometry` runs `group.asyncDraw()` over every pending
      // glyph in the block, serially. Separating it from the layer split tells
      // a text-heavy mega-block apart from one whose cost is re-parenting.
      this._convertPhaseMs.groupGlyph += performance.now() - tGeo
      if (epoch !== this._convertEpoch) {
        group.dispose()
        return
      }
      const objectId = String(group.objectId ?? '')
      if (
        !this.isConvertCurrent(
          sourceEntity,
          objectId,
          convertGen,
          epoch,
          'commit'
        )
      ) {
        group.dispose()
        return
      }
      this.syncGroupSpatialBoundsForIndexing(group)
      const spatial = this.prepareGroupSpatial(group)
      const children = this.detachGroupChildren(group, group.children)
      await this.commitGroupFragments(group, children, spatial, {
        progressive,
        epoch,
        layerZeroOnly: false
      })
      group.dispose()
      this.markGroupCommitted(progressive)
    } finally {
      this._convertPhaseMs.handleGroup += performance.now() - t0
    }
  }

  /**
   * Commits the linework of a text-bearing INSERT now and returns a job that
   * commits its text once fonts are ready, or `null` when the INSERT cannot be
   * split (no linework, or a pending text shell outside the child tree) and
   * must be deferred whole.
   *
   * Both halves are layer fragments sharing the INSERT object id, the same
   * shape {@link handleGroup} already produces for multi-layer blocks, so
   * selection, hiding and highlighting treat them as one object. Without the
   * split a title block's frame waited for its labels' fonts.
   */
  private async commitGroupLineworkFirst(
    group: AcTrGroup,
    progressive: boolean,
    epoch: number,
    convertGen: number
  ): Promise<(() => Promise<void>) | null> {
    const textHosts: THREE.Object3D[] = []
    const linework: THREE.Object3D[] = []
    for (const child of group.children) {
      if (AcTrView2d.isPendingGlyphHost(child)) {
        textHosts.push(child)
      } else {
        linework.push(child)
      }
    }
    if (linework.length === 0 || textHosts.length === 0) {
      return null
    }
    if (!AcTrView2d.pendingGlyphSourcesInHosts(group, textHosts)) {
      return null
    }

    const t0 = performance.now()
    const layerZeroOnly = group.isOnTheSameLayer
    this.syncGroupSpatialBoundsForIndexing(group)
    const spatial = this.prepareGroupSpatial(group)
    // Keep the text hosts on the group so its asyncDraw finds them later.
    group.children = textHosts
    for (const child of linework) {
      child.parent = null
    }
    await this.commitGroupFragments(group, linework, spatial, {
      progressive,
      epoch,
      layerZeroOnly
    })
    this.markGroupCommitted(progressive)
    this._convertPhaseMs.handleGroup += performance.now() - t0
    this._convertPhaseMs.insertsSplit++

    return async () => {
      const t1 = performance.now()
      try {
        await this.finishEntityGeometry(group, progressive)
        if (!this.isGroupCommitCurrent(group, epoch, convertGen)) {
          group.dispose()
          return
        }
        // Text boxes are only final after asyncDraw. Re-register the full
        // child box list (ensureChildIndex replaces the INSERT's child index)
        // so picking a block label hits it; a lazy template shares boxes
        // computed with the block and needs no update.
        const textSpatial: AcTrGroupSpatial = {
          aggregateSpatialBbox: spatial.aggregateSpatialBbox,
          spatialClip: spatial.spatialClip
        }
        if (!spatial.lazyChildren) {
          group.refreshWcsChildBoxesFromChildren()
          const childBoxes = AcTrView2d.copyChildBoxes(group)
          if (childBoxes.length > 0) {
            textSpatial.groupChildBoxes = childBoxes
            textSpatial.aggregateSpatialBbox = spatial.aggregateSpatialBbox
              .clone()
              .union(unionGroupWcsChildBoxes(group))
          }
        }
        const hosts = this.detachGroupChildren(group, group.children)
        await this.commitGroupFragments(group, hosts, textSpatial, {
          progressive,
          epoch,
          layerZeroOnly
        })
        group.dispose()
        this.markGroupCommitted(progressive)
      } finally {
        this._convertPhaseMs.handleGroup += performance.now() - t1
      }
    }
  }

  /**
   * Whether a direct INSERT child still has an empty glyph shell in it.
   */
  private static isPendingGlyphHost(child: THREE.Object3D): boolean {
    if (child instanceof AcTrGlyphEntity) {
      return !child.hasDrawableGeometry()
    }
    if (child instanceof AcTrGroup) {
      for (const entity of child.getSourceEntities()) {
        if (
          entity instanceof AcTrGlyphEntity &&
          !entity.hasDrawableGeometry()
        ) {
          return true
        }
      }
      return AcTrView2d.directChildrenHavePendingGlyphs(child)
    }
    if (child instanceof AcTrEntity) {
      return (
        hasPendingComplexLineTypeGlyphs(child) ||
        AcTrView2d.directChildrenHavePendingGlyphs(child)
      )
    }
    return false
  }

  /**
   * True when every pending glyph source of `group` sits inside `hosts`, so
   * the text half really holds all of the INSERT's text.
   */
  private static pendingGlyphSourcesInHosts(
    group: AcTrGroup,
    hosts: THREE.Object3D[]
  ): boolean {
    const pending = new Set<THREE.Object3D>()
    for (const entity of group.getSourceEntities()) {
      if (entity instanceof AcTrGlyphEntity && !entity.hasDrawableGeometry()) {
        pending.add(entity)
      }
    }
    if (pending.size === 0) {
      return true
    }
    for (const host of hosts) {
      host.traverse(node => {
        pending.delete(node)
      })
      if (pending.size === 0) {
        return true
      }
    }
    return pending.size === 0
  }

  private isGroupCommitCurrent(
    group: AcTrGroup,
    epoch: number,
    convertGen: number
  ): boolean {
    if (epoch !== this._convertEpoch) {
      return false
    }
    const objectId = String(group.objectId ?? '')
    return (
      !objectId ||
      (this._entityConvertGeneration.get(objectId) ?? 0) === convertGen
    )
  }

  private static copyChildBoxes(
    group: AcTrGroup
  ): AcEdSpatialQueryResultItem[] {
    return group.wcsChildBoxes.map(box => ({
      minX: box.minX,
      minY: box.minY,
      maxX: box.maxX,
      maxY: box.maxY,
      id: box.id
    }))
  }

  /**
   * Spatial data shared by every layer fragment of one INSERT.
   */
  private prepareGroupSpatial(group: AcTrGroup): AcTrGroupSpatial {
    // AcDbRenderingCache.draw (and similar paths such as AcDbTable) already call
    // applyMatrix on the group, which updates wcsBbbox and wcsChildBoxes to WCS.
    // Do not multiply group.matrix here — that would double-transform spatial bounds.
    const lazyChildren = (
      group.userData as { lazySpatialChildren?: AcTrLazySpatialChildren }
    ).lazySpatialChildren
    if (process.env.NODE_ENV !== 'production' && !lazyChildren) {
      assertAcTrGroupWcsBboxesConsistent(group)
    }

    const groupChildBoxes: AcEdSpatialQueryResultItem[] = lazyChildren
      ? []
      : AcTrView2d.copyChildBoxes(group)
    const aggregateSpatialBbox = lazyChildren
      ? group.wcsBbox.clone()
      : groupChildBoxes.length > 0
        ? unionGroupWcsChildBoxes(group)
        : group.wcsBbox.clone()
    if (groupChildBoxes.length > 0) {
      group.wcsBbox = aggregateSpatialBbox.clone()
    }
    // Top-level XCLIP lives on the INSERT group root. Layer fragments discard
    // that root, so snapshot it here and stamp onto every fragment entity.
    const spatialClip = (
      group.userData as {
        spatialClip?: AcTrGroupSpatial['spatialClip']
      }
    ).spatialClip
    return { lazyChildren, groupChildBoxes, aggregateSpatialBbox, spatialClip }
  }

  /**
   * Detaches `children` from `group` without THREE's per-child bookkeeping.
   */
  private detachGroupChildren(
    group: AcTrGroup,
    children: THREE.Object3D[]
  ): THREE.Object3D[] {
    // Important:
    // Sometimes one group may contain huge amount of objects (> 100,000). So it is important
    // to re-parent object with the fast approach. Calling add/remove method in THREE.Object3D
    // is very slow because it do lots of things
    // - Remove children from old group
    // - Insert them into new group
    // - Reset parent pointer
    // - Do one updateMatrixWorld() at the end (optional)
    // So we operate its children directly.
    group.children = []
    for (const child of children) {
      child.parent = null
    }
    return children
  }

  private markGroupCommitted(progressive: boolean) {
    if (progressive) {
      this.markProgressiveDirty()
      this._progressiveOpenFit.afterGeometryBatch(() =>
        this.getDrawingExtents()
      )
    } else {
      this.markInteractiveOpenDirty()
    }
  }

  /**
   * Adds `objects` (detached INSERT children) to the scene as one render
   * entity per layer, all carrying the INSERT object id.
   *
   * @param options.layerZeroOnly - Treat every child as authored on layer 0
   *   (a same-layer block), so all of them inherit the INSERT layer.
   */
  private async commitGroupFragments(
    group: AcTrGroup,
    objects: THREE.Object3D[],
    spatial: AcTrGroupSpatial,
    options: { progressive: boolean; epoch: number; layerZeroOnly: boolean }
  ) {
    const { progressive, epoch, layerZeroOnly } = options
    const objectsGroupByLayer: Map<string, THREE.Object3D[]> = new Map()
    objects.forEach(child => {
      if (child.visible === false) {
        return
      }
      const layerName = layerZeroOnly ? '0' : child.userData.layerName
      if (!objectsGroupByLayer.has(layerName)) {
        objectsGroupByLayer.set(layerName, [])
      }
      objectsGroupByLayer.get(layerName)?.push(child)
    })

    const renderContext = group.renderContext
    const groupObjectId = group.objectId
    const groupLayerName = group.layerName
    const { lazyChildren, aggregateSpatialBbox, spatialClip } = spatial
    const groupChildBoxes = spatial.groupChildBoxes ?? []
    // Every layer fragment shares one INSERT object id, and the child spatial
    // index is keyed by that id. Attaching the full child-box list to each
    // fragment makes addEntity rebuild the same index once per layer. A
    // whole-floor block (00-1~4F: 181515 children, 81 layers) spent ~74s
    // there while "Rendering drawing ..." stayed up.
    let registeredChildIndex = false
    const yieldToEventLoop = () =>
      new Promise<void>(resolve => setTimeout(resolve, 0))
    let lastGroupYieldAt = progressive ? performance.now() : 0
    for (const [layerName, layerObjects] of objectsGroupByLayer) {
      // Nested layer-0 may already be resolved to an inner INSERT layer during
      // flatten. Remaining "0" buckets inherit this (outermost) INSERT layer.
      const effectiveLayerName = layerName === '0' ? groupLayerName : layerName

      // Material remap must still treat authored layer-0 drawables as layer-0
      // ByLayer even when nest resolution already rewrote layerName.
      const sourceLayerForMaterials =
        layerZeroOnly ||
        layerObjects.some(object => {
          const data = object.userData as {
            authoredLayerName?: string
            layerName?: string
          }
          return (data.authoredLayerName ?? layerName) === '0'
        })
          ? '0'
          : layerName

      // Keep runtime layer metadata/material cache aligned with the inherited layer so
      // later layer style edits (color, linetype, lineweight, transparency) target this
      // object set correctly.
      this._inheritedLayerMaterialMapper.remap(
        layerObjects,
        sourceLayerForMaterials,
        effectiveLayerName
      )

      // One INSERT can expand to children from multiple layers. Here we create one
      // render entity per layer bucket but preserve the INSERT object id for all
      // buckets, so selection/highlight still maps back to the same database object.
      // Within each layer bucket, the object id remains unique in scene indexing.
      const entity = new AcTrEntity(renderContext)
      // Copy the INSERT matrix exactly — applyMatrix4 decomposes and drops
      // reflections from mirrored block scales.
      entity.matrix.copy(group.matrix)
      entity.matrixAutoUpdate = false
      entity.matrixWorldNeedsUpdate = true
      entity.objectId = groupObjectId
      entity.ownerId = group.ownerId
      // If block-definition entities are on layer "0", this bucket now uses the layer
      // of the block reference itself (effectiveLayerName).
      entity.layerName = effectiveLayerName
      entity.userData.insertLayerName = groupLayerName
      // Preserve XCLIP so BatchedGroup.addEntity can apply clippingPlanes —
      // without this, top-level spatial filters vanish when the INSERT is
      // split into per-layer fragments (nested clips on descendants still survive).
      if (spatialClip) {
        entity.userData.spatialClip = spatialClip
      }
      entity.wcsBbox = aggregateSpatialBbox.clone()
      const entityUserData = entity.userData as {
        spatialIndexChildBoxes?: AcEdSpatialQueryResultItem[]
      }
      if (!registeredChildIndex && lazyChildren) {
        ;(
          entity.userData as { lazySpatialChildren?: AcTrLazySpatialChildren }
        ).lazySpatialChildren = lazyChildren
        registeredChildIndex = true
      } else if (!registeredChildIndex && groupChildBoxes.length > 0) {
        entityUserData.spatialIndexChildBoxes = groupChildBoxes
        registeredChildIndex = true
      }

      // Important:
      // DO NOT USE spread operator when adding objects because it may be one very large array
      // and can result in maximum call stack size exceeded
      for (let i = 0; i < layerObjects.length; i++) {
        entity.add(layerObjects[i])
      }
      entity.updateMatrixWorld(true)
      this._layerAppearance.refreshTextMaterialsInObjectTree(entity)
      const tAdd = performance.now()
      this._scene.addEntity(entity, true)
      this._convertPhaseMs.addEntity += performance.now() - tAdd
      this.applySessionHiddenObjectState(groupObjectId)
      entity.dispose()

      // Progressive open hides the overlay at CONVERSION END while deferred
      // INSERT finalize may still split many layers — time-budgeted yields
      // so pan/zoom handlers can run between layer commits.
      if (
        progressive &&
        epoch === this._convertEpoch &&
        performance.now() - lastGroupYieldAt >=
          this._latencyExperiment.progressiveOpenYieldBudgetMs
      ) {
        await yieldToEventLoop()
        lastGroupYieldAt = performance.now()
      }
    }
  }

  private decreaseNumOfEntitiesToProcess() {
    this._numOfEntitiesToProcess--
    if (this._numOfEntitiesToProcess < 0) {
      this._numOfEntitiesToProcess = 0
      log.warn(
        'Something wrong! The number of entities to process should not be less than 0.'
      )
    } else if (this._numOfEntitiesToProcess === 0) {
      // Always mark dirty when the queue drains. Progressive open throttles
      // mid-open paints, so the last batch would otherwise never redraw until
      // the user pans/zooms (animate bails when !_isDirty && !_htmlDirty &&
      // !stillLoading).
      this._isDirty = true
      // Missed images (and fonts already tracked) are collected during convert;
      // notify the Resources / External References palette once the queue is idle.
      eventBus.emit('missed-data-changed', {})
    }
    this.stampEntityProcessingIdle()
  }

  /**
   * Zooms to batch geometry once, after entity convert has drained.
   */
  private frameOpenLineworkIfReady() {
    if (!this._openLineworkFramePending || this.isConvertingEntities) {
      return
    }
    const box = this.getDrawingExtents()
    if (!box || box.isEmpty()) {
      this._openLineworkFramePending = false
      return
    }
    this._openLineworkFramePending = false
    // Programmatic so a progressive open does not treat this as a user zoom
    // and skip the glyph-aware final fit.
    this._progressiveOpenFit.frameProgrammatically(box)
  }

  /**
   * Records the moment convert and deferred glyph jobs are both idle.
   * Intermediate completions (linework done, text still queued) do not stamp.
   */
  private stampEntityProcessingIdle() {
    if (this._numOfEntitiesToProcess === 0 && this._pendingGeometryJobs === 0) {
      this._entityProcessingIdleAt = performance.now()
      // Coalesce: deferred waves can briefly hit 0 pending before the next
      // enqueue; delay flush so one open prefers a single InstancedMesh build.
      this.scheduleMeshGlyphWorldBatchFlush()
      // Release block templates after INSERT convert/glyph work finishes.
      // Clearing at converter END was too early (convert still draining);
      // keeping templates until the next open kept baked shells in memory and
      // OOMed large drawings.
      AcDbRenderingCache.instance.clear()
    }
  }

  private _meshGlyphFlushTimer: ReturnType<typeof setTimeout> | null = null

  private clearMeshGlyphFlushTimer(): void {
    if (this._meshGlyphFlushTimer != null) {
      clearTimeout(this._meshGlyphFlushTimer)
      this._meshGlyphFlushTimer = null
    }
  }

  /**
   * Schedules {@link flushMeshGlyphWorldBatch} on the next macrotask if the
   * convert/glyph pools are still idle.
   */
  private scheduleMeshGlyphWorldBatchFlush(): void {
    const mtextRenderer = AcTrMTextRenderer.getInstance()
    if (!mtextRenderer.getMeshGlyphInstancing()) {
      return
    }
    this.clearMeshGlyphFlushTimer()
    const epoch = this._convertEpoch
    this._meshGlyphFlushTimer = setTimeout(() => {
      this._meshGlyphFlushTimer = null
      if (epoch !== this._convertEpoch) {
        return
      }
      // Convert/glyph pools can go busy again during the 16ms coalesce window.
      // Reschedule instead of dropping the flush — otherwise late asyncDraw
      // waves never build InstancedMeshes (or only an early partial flush
      // sticks around).
      if (this._numOfEntitiesToProcess > 0 || this._pendingGeometryJobs > 0) {
        this.scheduleMeshGlyphWorldBatchFlush()
        return
      }
      this.flushMeshGlyphWorldBatch()
    }, 16)
  }

  /**
   * Builds scene-level mesh-glyph InstancedMeshes after deferred asyncDraw
   * drains. No-op unless {@link AcTrMTextRenderer.setMeshGlyphInstancing}.
   *
   * Cancels any pending coalesce timer so callers (HTML export) can flush
   * synchronously without waiting for the 16ms delay.
   */
  flushMeshGlyphWorldBatch(): void {
    this.clearMeshGlyphFlushTimer()
    const mtextRenderer = AcTrMTextRenderer.getInstance()
    if (!mtextRenderer.getMeshGlyphInstancing()) {
      return
    }
    const { placements, buckets } = mtextRenderer.flushMeshGlyphInstances(
      this._scene.internalScene,
      (layerName, ownerId) =>
        this.resolveMeshGlyphLayerParent(layerName, ownerId)
    )
    if (placements > 0) {
      // Prefix for headless CLI console forwarding.
      console.log(
        `[cad-simple-viewer-cli] mesh glyph InstancedMesh flush: placements=${placements} buckets=${buckets}`
      )
      // Flush can run while `_isDirty` was already cleared after the last
      // paint; without this, InstancedMesh text stays invisible until pan.
      this._isDirty = true
    }
  }

  /**
   * Parents mesh glyphs under the layout that owns the entity.
   *
   * Every layout has a layer group for each layer name. Preferring the active
   * layout puts model-space TrueType text into the paper-space group while a
   * paper layout is current, so viewports (which draw model space) never see
   * it. When `ownerId` names a layout, only that layout's layer is used.
   * Glyphs with no layout owner still follow the active layout.
   */
  private resolveMeshGlyphLayerParent(
    layerName: string,
    ownerId?: string
  ): THREE.Object3D | undefined | null {
    const owner = ownerId?.trim()
    if (owner) {
      const layout = this._scene.layouts.get(owner)
      if (!layout) {
        return null
      }
      return layout.getLayer(layerName)?.internalObject ?? null
    }
    const active = this._scene.activeLayout?.getLayer(layerName)
    if (active) {
      return active.internalObject
    }
    for (const layout of this._scene.layouts.values()) {
      const layer = layout.getLayer(layerName)
      if (layer) {
        return layer.internalObject
      }
    }
    return null
  }
}
