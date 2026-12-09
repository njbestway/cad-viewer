const mockFontLoaderInstances: MockAcApFontLoader[] = []

class MockAcApFontLoader {
  private _baseUrl = ''
  load = jest.fn(() => Promise.resolve())
  avaiableFonts = []
  fontLoader = {}
  getAvaiableFonts = jest.fn(async () => [])

  constructor() {
    mockFontLoaderInstances.push(this)
  }

  get baseUrl() {
    return this._baseUrl
  }

  set baseUrl(value: string) {
    this._baseUrl = value
  }
}

const mockInitialize = jest.fn()
const mockSetRenderMode = jest.fn()
const mockGetRenderMode = jest.fn(() => 'worker')
const mockSetDefaultFonts = jest.fn(() => Promise.resolve())
const mockSetLazyFontLoading = jest.fn(() => Promise.resolve())
const mockSetAwaitFontsBeforeDraw = jest.fn(() => Promise.resolve())
const mockSetFontUrl = jest.fn()
const mockLoadFonts = jest.fn(() => Promise.resolve([]))

jest.mock('../src/app/AcApFontLoader', () => ({
  AcApFontLoader: MockAcApFontLoader
}))

jest.mock('@mlightcad/three-renderer', () => ({
  // Workspace-only OPENPROF asyncDraw counters (see AcApOpenFileProfiler).
  AcTrGroup: {
    resetAsyncDrawTimings: jest.fn(),
    getAsyncDrawTimings: jest.fn(() => ({ glyph: 0, bbox: 0 }))
  },
  AcTrMTextRenderer: {
    getInstance: jest.fn(() => ({
      initialize: mockInitialize,
      setRenderMode: mockSetRenderMode,
      getRenderMode: mockGetRenderMode,
      setDefaultFonts: mockSetDefaultFonts,
      setLazyFontLoading: mockSetLazyFontLoading,
      setAwaitFontsBeforeDraw: mockSetAwaitFontsBeforeDraw,
      setFontUrl: mockSetFontUrl,
      loadFonts: mockLoadFonts
    })),
    resetInstance: jest.fn()
  }
}))

jest.mock('../src/view', () => ({
  AcTrView2d: jest.fn().mockImplementation(() => ({
    container: {},
    editor: {
      clearScriptInputs: jest.fn(),
      enqueueScriptInputs: jest.fn(),
      inputManager: {
        isMobilePromptOpen: false,
        mobileChrome: {
          prepareAccessory: jest.fn(),
          clearAccessory: jest.fn()
        },
        sessionAccessoryHost: {
          host: {},
          type: 'desktop'
        },
        selectionSessionAccessory: null
      }
    },
    renderer: { context: { database: undefined } },
    clear: jest.fn(),
    zoomToFitDrawing: jest.fn(),
    zoomToSmartExtents: jest.fn(),
    getSmartDrawingExtents: jest.fn(async () => undefined),
    zoomTo: jest.fn(),
    ensureLayoutView: jest.fn(),
    bindDrawDatabase: jest.fn(),
    syncDisplaySysVars: jest.fn(),
    captureSessionState: jest.fn(() => ({})),
    restoreSessionState: jest.fn(),
    beginNewSession: jest.fn(() => ({})),
    stopAnimationLoop: jest.fn(),
    disposeSessionState: jest.fn(),
    selectionSet: { ids: [], clear: jest.fn(), add: jest.fn() }
  }))
}))

jest.mock('../src/app/AcApDocument', () => ({
  AcApDocument: jest.fn().mockImplementation(() => ({
    isReusableUntitled: true,
    destroy: jest.fn(),
    openMode: 0,
    database: {
      events: {
        openProgress: {
          addEventListener: jest.fn()
        }
      },
      ltscale: 1,
      celtscale: 1,
      lwdisplay: false,
      extents: {
        isEmpty: jest.fn(() => true)
      },
      tables: {
        blockTable: {
          modelSpace: {
            objectId: 'model-space'
          }
        }
      },
      currentSpaceId: 'model-space'
    }
  }))
}))

jest.mock('../src/app/AcApXrefManager', () => ({
  AcApXrefManager: {
    instance: {
      clearAll: jest.fn()
    }
  }
}))

jest.mock('../src/app/AcApProgress', () => ({
  AcApProgress: jest.fn().mockImplementation(() => ({
    hide: jest.fn(),
    show: jest.fn(),
    setMessage: jest.fn(),
    setOverlayColor: jest.fn(),
    setPointerEventsBlocked: jest.fn()
  }))
}))

jest.mock('../src/app/AcApContext', () => ({
  AcApContext: jest.fn().mockImplementation((view, doc) => ({
    view,
    doc,
    suspend: jest.fn(),
    resume: jest.fn(),
    dispose: jest.fn()
  }))
}))

jest.mock('../src/plugin/AcApPluginManager', () => ({
  AcApPluginManager: jest.fn().mockImplementation(() => ({
    unloadAllPlugins: jest.fn(() => Promise.resolve()),
    setContext: jest.fn(),
    loadPluginsFromConfig: jest.fn(() =>
      Promise.resolve({ loaded: [], failed: [] })
    ),
    loadPluginsFromFolder: jest.fn(() =>
      Promise.resolve({ loaded: [], failed: [] })
    )
  }))
}))

jest.mock('../src/ui/AcUiDrawStyleSessionAccessory', () => ({
  AcUiDrawStyleSessionAccessory: jest.fn().mockImplementation(() => ({
    setActiveKind: jest.fn(),
    createSessionAccessory: jest.fn(),
    dispose: jest.fn()
  }))
}))

jest.mock('../src/editor/input/ui/AcEdDesktopSessionAccessoryChrome', () => ({
  AcEdDesktopSessionAccessoryChrome: jest.fn().mockImplementation(() => ({
    dispose: jest.fn()
  }))
}))

jest.mock('../src/command/measure/AcApRegisterMeasureCommands', () => ({
  registerMeasureCommands: jest.fn()
}))

jest.mock('../src/command/markup/AcApRegisterMarkupCommands', () => ({
  registerMarkupCommands: jest.fn()
}))

jest.mock('../src/command/AcApInstallDrawStyleSessionAccessory', () => ({
  acapInstallDrawStyleSessionAccessory: jest.fn(),
  acapGetDrawStyleSessionAccessory: jest.fn()
}))

jest.mock('../src/editor', () => ({
  AcEdCommandStack: jest.fn().mockImplementation(() => ({
    addCommand: jest.fn(),
    lookupGlobalCmd: jest.fn(),
    lookupLocalCmd: jest.fn(),
    searchCommandsByPrefix: jest.fn(),
    cancelActive: jest.fn(() => Promise.resolve())
  })),
  AcEdOpenMode: {
    Read: 0
  },
  eventBus: {
    emit: jest.fn()
  }
}))

jest.mock('../src/command', () => {
  const commandNames = [
    'AcApAboutCmd',
    'AcApArcCmd',
    'AcApArrayCloseCmd',
    'AcApArrayCmd',
    'AcApArrayEditCmd',
    'AcApArrayPathCmd',
    'AcApArrayPolarCmd',
    'AcApArrayRectCmd',
    'AcApCacheFontCmd',
    'AcApCircleCmd',
    'AcApClearMarkupsCmd',
    'AcApClearMeasurementsCmd',
    'AcApCloseCmd',
    'AcApCommandLineCmd',
    'AcApCommandLineHideCmd',
    'AcApConvertToBmpCmd',
    'AcApConvertToDxfCmd',
    'AcApConvertToJpgCmd',
    'AcApConvertToPngCmd',
    'AcApEntityPreviewCmd',
    'AcApCopyCmd',
    'AcApCopyBaseCmd',
    'AcApCopyClipCmd',
    'AcApCutClipCmd',
    'AcApPasteBlockCmd',
    'AcApPasteClipCmd',
    'AcApPasteOrigCmd',
    'AcApDimAlignedCmd',
    'AcApDimAngularCmd',
    'AcApDimArcCmd',
    'AcApDimBaselineCmd',
    'AcApDimContinueCmd',
    'AcApDimDiameterCmd',
    'AcApDimLinearCmd',
    'AcApDimOrdinateCmd',
    'AcApDimRadiusCmd',
    'AcApEllipseCmd',
    'AcApObjectScaleCmd',
    'AcApEraseCmd',
    'AcApExplodeCmd',
    'AcApExtendCmd',
    'AcApFilletCmd',
    'AcApChamferCmd',
    'AcApJoinCmd',
    'AcApDashBSearchCmd',
    'AcApDashGroupCmd',
    'AcApGroupCmd',
    'AcApGroupEditCmd',
    'AcApHideObjectsCmd',
    'AcApHatchCmd',
    'AcApImageAttachCmd',
    'AcApInsertCmd',
    'AcApLayerCloseCmd',
    'AcApLayerCmd',
    'AcApLayerCurCmd',
    'AcApLayerDelCmd',
    'AcApLayerFreezeCmd',
    'AcApLayerIsoCmd',
    'AcApLayerLockCmd',
    'AcApLayerOnCmd',
    'AcApLayerPCmd',
    'AcApLayerThawCmd',
    'AcApLayerUnisoCmd',
    'AcApLayerUnlockCmd',
    'AcApLayoffCmd',
    'AcApLeaderCmd',
    'AcApLineCmd',
    'AcApLogCmd',
    'AcApMLeaderCmd',
    'AcApMLeaderEditCmd',
    'AcApMarkupArrowCmd',
    'AcApMarkupCalloutCmd',
    'AcApMarkupCircleCmd',
    'AcApMarkupCloudCmd',
    'AcApMarkupExportCmd',
    'AcApMarkupHighlightCmd',
    'AcApMarkupImportCmd',
    'AcApMarkupLineCmd',
    'AcApMarkupRectCmd',
    'AcApMarkupStampCmd',
    'AcApMarkupTextCmd',
    'AcApMarkupVisibilityCmd',
    'AcApMeasureAngleCmd',
    'AcApMeasureArcCmd',
    'AcApMeasureAreaCmd',
    'AcApMeasureContinuousCmd',
    'AcApMeasureDistanceCmd',
    'AcApMeasurementExportCmd',
    'AcApMeasurementImportCmd',
    'AcApMeasurementVisibilityCmd',
    'AcApMeasurePointCmd',
    'AcApMLineCmd',
    'AcApMirrorCmd',
    'AcApMoveCmd',
    'AcApMTextCmd',
    'AcApOffsetCmd',
    'AcApOpenCmd',
    'AcApPanCmd',
    'AcApPointCmd',
    'AcApPolygonCmd',
    'AcApPolylineCmd',
    'AcApQNewCmd',
    'AcApRayCmd',
    'AcApReadingModeCmd',
    'AcApRectCmd',
    'AcApRegenCmd',
    'AcApRevCloudCmd',
    'AcApRedoCmd',
    'AcApRibbonCmd',
    'AcApRibbonCloseCmd',
    'AcApRotateCmd',
    'AcApScaleCmd',
    'AcApSelectAllCmd',
    'AcApSelectCmd',
    'AcApShortCutToolbarCmd',
    'AcApShortCutToolbarHideCmd',
    'AcApSketchCmd',
    'AcApSplineCmd',
    'AcApSwitchBgCmd',
    'AcApSysVarCmd',
    'AcApTrimCmd',
    'AcApUcsCmd',
    'AcApUndoCmd',
    'AcApUngroupCmd',
    'AcApUnisolateObjectsCmd',
    'AcApViewRestoreCmd',
    'AcApXAttachCmd',
    'AcApXClipCmd',
    'AcApXLineCmd',
    'AcApZoomCmd'
  ]
  return {
    ...Object.fromEntries(
      commandNames.map(name => [
        name,
        jest.fn().mockImplementation(() => ({ trigger: jest.fn() }))
      ])
    ),
    acapBindMarkupSession: jest.fn(),
    acapInstallMarkupSessionBootstrap: jest.fn(),
    acapInstallRibbonStateSync: jest.fn(),
    acapDisposeMarkupSession: jest.fn(),
    resetMarkupSession: jest.fn(),
    resetMeasurementSession: jest.fn()
  }
})

jest.mock('@mlightcad/data-model', () => ({
  AcCmColor: jest.fn(),
  AcCmEventManager: jest.fn().mockImplementation(() => ({
    addEventListener: jest.fn(),
    removeEventListener: jest.fn(),
    dispatch: jest.fn()
  })),
  AcDbDatabaseConverterManager: {
    instance: {
      register: jest.fn()
    }
  },
  AcDbRenderingCache: {
    profiling: false,
    resetProfile: jest.fn()
  },
  AcDbFileType: {
    DXF: 'DXF',
    DWG: 'DWG'
  },
  // AcApDocManager → OptionsCmd → OptionsDialog → SettingManager evaluates
  // DEFAULT_VALUES.osnapModes at module load; keep the enum + mask helper here.
  AcDbOsnapMode: {
    EndPoint: 1,
    MidPoint: 2,
    Center: 3,
    Node: 4,
    Quadrant: 5,
    Intersection: 6,
    Insertion: 7,
    Perpendicular: 8,
    Tangent: 9,
    Nearest: 10,
    Centroid: 11
  },
  acdbOsnapModesToMask: (modes: number[]) =>
    modes.reduce((mask, mode) => mask | (1 << (mode - 1)), 0),
  AcDbSystemVariables: {
    LTSCALE: 'LTSCALE',
    CELTSCALE: 'CELTSCALE',
    MODELBKCOLOR: 'MODELBKCOLOR',
    PAPERBKCOLOR: 'PAPERBKCOLOR',
    CANNOSCALE: 'CANNOSCALE',
    ANNOALLVISIBLE: 'ANNOALLVISIBLE',
    ROLLOVERTIPS: 'ROLLOVERTIPS'
  },
  AcDbSysVarManager: {
    instance: jest.fn(() => ({
      getAllDescriptors: jest.fn(() => []),
      getDescriptor: jest.fn(() => undefined),
      registerVar: jest.fn(),
      getVar: jest.fn(() => 0),
      setVar: jest.fn(),
      setRibbonState: jest.fn(),
      events: {
        sysVarChanged: {
          addEventListener: jest.fn(),
          removeEventListener: jest.fn(),
          dispatch: jest.fn()
        }
      }
    }))
  },
  AcGeBox2d: jest.fn(),
  acdbHostApplicationServices: jest.fn(() => ({})),
  log: {
    error: jest.fn(),
    info: jest.fn(),
    warn: jest.fn()
  }
}))

import { log } from '@mlightcad/data-model'

import { AcApDocManager } from '../src/app/AcApDocManager'
import * as layoutHealing from '../src/app/acapHealModelLayoutLink'
import { AcApProgress } from '../src/app/AcApProgress'
import { acapDisposeNotificationService } from '../src/app/notification'
import { AcEdOpenMode } from '../src/editor/view/AcEdOpenMode'

describe('AcApDocManager initialization', () => {
  beforeEach(() => {
    ;(AcApDocManager as unknown as { _instance: unknown })._instance = undefined
    acapDisposeNotificationService()
    mockFontLoaderInstances.length = 0
    mockInitialize.mockClear()
    mockSetRenderMode.mockClear()
    mockGetRenderMode.mockClear()
    mockGetRenderMode.mockReturnValue('worker')
    mockSetDefaultFonts.mockClear()
    mockSetLazyFontLoading.mockClear()
    mockSetAwaitFontsBeforeDraw.mockClear()
    mockSetFontUrl.mockClear()
    mockLoadFonts.mockClear()
    mockLoadFonts.mockResolvedValue([])
  })

  it.each([
    ['default', undefined, true],
    ['disabled', false, false]
  ])(
    'applies %s entity hover settings to both views',
    (_description, option, expected) => {
      AcApDocManager.createInstance({
        simpleUi: false,
        entityHoverEnabled: option
      })
      const manager = AcApDocManager.instance

      expect(manager.entityHoverEnabled).toBe(expected)
      expect(manager.mainView.entityHoverEnabled).toBe(expected)

      manager.entityHoverEnabled = !expected
      const splitView = manager.ensureSplitView({} as HTMLElement)
      expect(splitView.entityHoverEnabled).toBe(!expected)

      manager.entityHoverEnabled = expected
      expect(manager.mainView.entityHoverEnabled).toBe(expected)
      expect(splitView.entityHoverEnabled).toBe(expected)
    }
  )

  it.each([
    ['default', undefined, true],
    ['disabled', false, false]
  ])(
    'configures %s open-file branding without changing the busy indicator',
    (_description, showBrand, expected) => {
      const progress = jest.mocked(AcApProgress)
      progress.mockClear()

      AcApDocManager.createInstance({
        simpleUi: false,
        openFileProgressShowBrand: showBrand
      })

      expect(progress).toHaveBeenNthCalledWith(
        1,
        expect.objectContaining({ showBrand: expected })
      )
      expect(progress).toHaveBeenNthCalledWith(2, { host: expect.anything() })
    }
  )

  it('configures the font loader to download fonts from the custom base URL', async () => {
    const baseUrl = 'https://cdn.example.com/cad-data/'

    const manager = AcApDocManager.createInstance({
      simpleUi: false,
      baseUrl
    })

    await manager?.loadFonts(['simkai'])

    expect(mockFontLoaderInstances[0].baseUrl).toBe(`${baseUrl}fonts/`)
    expect(mockFontLoaderInstances[0].load).toHaveBeenCalledWith(['simkai'])
  })

  it('syncs the default fonts preset to the mtext renderer after worker init', () => {
    AcApDocManager.createInstance({ simpleUi: false })

    expect(mockInitialize).toHaveBeenCalled()
    expect(mockSetDefaultFonts).toHaveBeenCalledWith(['simsun', 'hztxt'])
    expect(mockSetFontUrl).toHaveBeenCalled()
  })

  it('configures main-thread mtext rendering before initializing workers', () => {
    AcApDocManager.createInstance({
      simpleUi: false,
      useMainThreadDraw: true
    })

    expect(mockSetRenderMode).toHaveBeenCalledWith('main')
    expect(mockInitialize).toHaveBeenCalled()
    expect(mockSetRenderMode.mock.invocationCallOrder[0]).toBeLessThan(
      mockInitialize.mock.invocationCallOrder[0]
    )
  })
})

describe('AcApDocManager preset fonts for open', () => {
  beforeEach(() => {
    ;(AcApDocManager as unknown as { _instance: unknown })._instance = undefined
    acapDisposeNotificationService()
    mockGetRenderMode.mockReset()
    mockGetRenderMode.mockReturnValue('worker')
    mockLoadFonts.mockReset()
    mockLoadFonts.mockResolvedValue([])
  })

  it('loads the full preset into all workers and reuses the promise', async () => {
    const manager = AcApDocManager.createInstance({ simpleUi: false })
    mockLoadFonts.mockClear()

    const first = manager!.ensurePresetFontsForOpen()
    const second = manager!.ensurePresetFontsForOpen()
    expect(first).toBe(second)

    await first

    expect(mockLoadFonts).toHaveBeenCalledTimes(1)
    const call = mockLoadFonts.mock.calls[0] as unknown as [
      string[],
      { scope?: string } | undefined
    ]
    const names = call[0]
    const options = call[1]
    expect(names.length).toBeGreaterThan(0)
    expect(names).toEqual(expect.arrayContaining(['simsun', 'hztxt', 'amgdt']))
    expect(options).toEqual({ scope: 'all' })
    expect(manager!.lastPresetFontsForOpen).toEqual(names)
  })

  it('loads preset via FontManager.requestFonts in main-thread mode', async () => {
    const { FontManager } = await import('@mlightcad/mtext-renderer')
    const requestFonts = jest
      .spyOn(FontManager.instance, 'requestFonts')
      .mockResolvedValue([])
    mockGetRenderMode.mockReturnValue('main')

    const manager = AcApDocManager.createInstance({
      simpleUi: false,
      useMainThreadDraw: true
    })
    mockLoadFonts.mockClear()
    requestFonts.mockClear()

    await manager!.ensurePresetFontsForOpen()

    expect(mockLoadFonts).not.toHaveBeenCalled()
    expect(requestFonts).toHaveBeenCalledTimes(1)
    const requested = requestFonts.mock.calls[0][0] as readonly string[]
    expect(requested.length).toBeGreaterThan(0)
    requestFonts.mockRestore()
  })

  it('kicks ensurePresetFontsForOpen from onBeforeOpenDocument without awaiting it', () => {
    const manager = AcApDocManager.createInstance({ simpleUi: false })
    let ensureCalled = false
    let ensureSettled = false
    let settleTimer: ReturnType<typeof setTimeout> | undefined
    ;(
      manager as unknown as { ensurePresetFontsForOpen: () => Promise<void> }
    ).ensurePresetFontsForOpen = () => {
      ensureCalled = true
      return new Promise<void>(resolve => {
        settleTimer = setTimeout(() => {
          ensureSettled = true
          resolve()
        }, 50)
      })
    }
    ;(
      manager as unknown as {
        _openFileProgress: { setSeeThroughOverlay: (v: boolean) => void }
      }
    )._openFileProgress.setSeeThroughOverlay = jest.fn()
    ;(
      manager as unknown as {
        _openFileProfiler: { begin: (db: unknown) => void }
      }
    )._openFileProfiler.begin = jest.fn()
    ;(
      manager as unknown as {
        onBeforeOpenDocument: (options?: unknown, replace?: boolean) => void
      }
    ).onBeforeOpenDocument({}, false)

    expect(ensureCalled).toBe(true)
    // Open continues while preset load is still in flight.
    expect(ensureSettled).toBe(false)
    if (settleTimer) clearTimeout(settleTimer)
  })

  it('does not preload preset fonts when opening the blank new-drawing template', async () => {
    const manager = AcApDocManager.createInstance({ simpleUi: false })
    const internals = manager as unknown as {
      ensurePresetFontsForOpen: () => Promise<void>
      ensureOpenSession: () => Promise<boolean>
      beginOpenProgress: () => void
      onAfterOpenDocument: () => void
      _openFileProgress: {
        setSeeThroughOverlay: (v: boolean) => void
        beginOpen: (db: unknown) => Promise<void>
      }
      _openFileProfiler: { begin: (db: unknown) => void }
      context: {
        doc: {
          database: unknown
          openUri: () => Promise<boolean>
          resetNewDocumentIdentity: () => void
        }
      }
    }
    const ensure = jest.fn(() => Promise.resolve())
    internals.ensurePresetFontsForOpen = ensure
    internals.ensureOpenSession = async () => true
    internals.beginOpenProgress = jest.fn()
    internals.onAfterOpenDocument = jest.fn()
    internals._openFileProgress.setSeeThroughOverlay = jest.fn()
    internals._openFileProgress.beginOpen = jest.fn(async () => undefined)
    internals._openFileProfiler.begin = jest.fn()
    internals.context.doc.openUri = jest.fn(async () => true)
    internals.context.doc.resetNewDocumentIdentity = jest.fn()
    manager!.curView.renderer.context.database = manager!.curDocument.database

    await manager!.newDocument()

    // The template has no text: fonts load lazily when text is first drawn.
    expect(ensure).not.toHaveBeenCalled()
  })
})

describe('AcApDocManager disableExport', () => {
  beforeEach(() => {
    ;(AcApDocManager as unknown as { _instance: unknown })._instance = undefined
    acapDisposeNotificationService()
  })

  it('defaults to enabling export commands', () => {
    const manager = AcApDocManager.createInstance({ simpleUi: false })
    expect(manager?.disableExport).toBe(false)

    const addCommand = (
      manager!.commandManager as unknown as { addCommand: jest.Mock }
    ).addCommand
    const registered = addCommand.mock.calls.map(
      (call: unknown[]) => call[1] as string
    )
    expect(registered).toContain('cdxf')
    expect(registered).toContain('pngout')
    expect(registered).toContain('jpgout')
    expect(registered).toContain('bmpout')
  })

  it('skips built-in export commands when disableExport is true', () => {
    const manager = AcApDocManager.createInstance({
      simpleUi: false,
      disableExport: true
    })
    expect(manager?.disableExport).toBe(true)

    const addCommand = (
      manager!.commandManager as unknown as { addCommand: jest.Mock }
    ).addCommand
    const registered = addCommand.mock.calls.map(
      (call: unknown[]) => call[1] as string
    )
    expect(registered).not.toContain('cdxf')
    expect(registered).not.toContain('pngout')
    expect(registered).not.toContain('jpgout')
    expect(registered).not.toContain('bmpout')
    expect(registered).toContain('open')
  })
})

describe('AcApDocManager document sessions', () => {
  beforeEach(() => {
    ;(AcApDocManager as unknown as { _instance: unknown })._instance = undefined
    acapDisposeNotificationService()
  })

  it('starts with one document session', () => {
    const manager = AcApDocManager.createInstance({ simpleUi: false })
    expect(manager?.documentCount).toBe(1)
    expect(manager?.documents).toHaveLength(1)
    expect(manager?.mdiActiveDocument).toBe(manager?.curDocument)
    expect(manager?.activeSessionId).toMatch(/^doc-/)
  })

  it('activateDocument is a no-op for the current document', async () => {
    const manager = AcApDocManager.createInstance({ simpleUi: false })
    await expect(manager!.activateDocument(manager!.curDocument)).resolves.toBe(
      true
    )
    expect(manager!.documentCount).toBe(1)
  })

  it('closeDocument on the last drawing keeps one untitled session', async () => {
    const manager = AcApDocManager.createInstance({ simpleUi: false })
    const first = manager!.curDocument
    await manager!.closeDocument()
    expect(manager!.documentCount).toBe(1)
    expect(manager!.curDocument).not.toBe(first)
  })
})

describe('AcApDocManager open lifecycle events', () => {
  beforeEach(() => {
    ;(AcApDocManager as unknown as { _instance: unknown })._instance = undefined
    acapDisposeNotificationService()
  })

  afterEach(() => {
    jest.useRealTimers()
  })

  it('queues overlapping opens and continues after an open fails', async () => {
    const manager = AcApDocManager.createInstance({ simpleUi: false })!
    const internals = manager as unknown as {
      ensureOpenSession: () => Promise<boolean>
      beginOpenProgress: () => void
      onBeforeOpenDocument: () => void
      onAfterOpenDocument: () => void
      _openFileProgress: { beginOpen: () => Promise<void> }
      _openFileProfiler: { cancel: () => void }
    }
    internals.ensureOpenSession = jest.fn(async () => false)
    internals.beginOpenProgress = jest.fn()
    internals.onBeforeOpenDocument = jest.fn()
    internals.onAfterOpenDocument = jest.fn()
    internals._openFileProgress.beginOpen = jest.fn(async () => undefined)
    internals._openFileProfiler.cancel = jest.fn()
    let finishFirst!: (result: boolean) => void
    const openUri = jest
      .fn()
      .mockImplementationOnce(
        () =>
          new Promise<boolean>(resolve => {
            finishFirst = resolve
          })
      )
      .mockRejectedValueOnce(new Error('open failed'))
      .mockResolvedValueOnce(true)
    manager.curDocument.openUri = openUri

    const first = manager.openUrl('first.dxf')
    const second = manager.openUrl('second.dxf')
    const third = manager.openUrl('third.dxf')
    const secondFailure = expect(second).rejects.toThrow('open failed')
    await new Promise(resolve => setTimeout(resolve, 0))
    expect(openUri).toHaveBeenCalledTimes(1)
    finishFirst(true)
    await expect(first).resolves.toBe(true)
    await secondFailure
    await expect(third).resolves.toBe(true)
    expect(openUri).toHaveBeenCalledTimes(3)
  })

  it('holds queued opens until the previous initial scene settles', async () => {
    const manager = AcApDocManager.createInstance({ simpleUi: false })!
    const internals = manager as unknown as {
      _pendingOpenScene?: { settled: Promise<void> }
      enqueueOpen: <T>(open: () => Promise<T>) => Promise<T>
    }
    let settle!: () => void
    const settled = new Promise<void>(resolve => {
      settle = resolve
    })
    const first = internals.enqueueOpen(async () => {
      internals._pendingOpenScene = { settled }
      return true
    })
    const secondOpen = jest.fn(async () => true)
    const second = internals.enqueueOpen(secondOpen)
    await expect(first).resolves.toBe(true)
    await new Promise(resolve => setTimeout(resolve, 0))
    expect(secondOpen).not.toHaveBeenCalled()
    internals._pendingOpenScene = undefined
    settle()
    await expect(second).resolves.toBe(true)
    expect(secondOpen).toHaveBeenCalledTimes(1)
  })

  it('keeps a newly created session when a failed read has recoverable content', async () => {
    const manager = AcApDocManager.createInstance({ simpleUi: false })!
    const internals = manager as unknown as {
      ensureOpenSession: () => Promise<boolean>
      beginOpenProgress: () => void
      onBeforeOpenDocument: () => void
      onAfterOpenDocument: () => boolean
      closeFailedOpenSession: () => Promise<void>
      _openFileProgress: { beginOpen: () => Promise<void> }
    }
    internals.ensureOpenSession = jest.fn(async () => true)
    internals.beginOpenProgress = jest.fn()
    internals.onBeforeOpenDocument = jest.fn(() => 1)
    internals.onAfterOpenDocument = jest.fn(() => true)
    internals.closeFailedOpenSession = jest.fn(async () => undefined)
    internals._openFileProgress.beginOpen = jest.fn(async () => undefined)
    manager.curDocument.openUri = jest.fn(async () => false)

    await expect(manager.openUrl('partial.dxf')).resolves.toBe(false)
    expect(internals.onAfterOpenDocument).toHaveBeenCalledWith(
      false,
      expect.any(Object),
      1
    )
    expect(internals.closeFailedOpenSession).not.toHaveBeenCalled()
  })

  it('reports a rendered scene only after layout repair, including partial geometry', async () => {
    const manager = AcApDocManager.createInstance({ simpleUi: false })!
    const database = manager.curDocument.database
    const view = {
      renderer: { context: { database } },
      activeLayoutBtrId: 'model-space',
      sceneRenderCount: 0,
      sceneRenderFailureCount: 0,
      entityGeometryFailureCount: 4,
      isProcessingEntities: false,
      isDirty: false,
      width: 640,
      height: 480
    }
    const pending = {
      doc: manager.curDocument,
      database,
      view,
      mode: AcEdOpenMode.Read,
      operationId: 7,
      geometryFailures: 3,
      abort: new AbortController(),
      settled: Promise.resolve(),
      settle: jest.fn()
    }
    const internals = manager as unknown as {
      _pendingOpenScene: typeof pending
      observeInitialScene: (
        operation: typeof pending,
        layoutId: string,
        recovered: boolean,
        repair: Promise<boolean>,
        framing: Promise<void>
      ) => Promise<void>
    }
    internals._pendingOpenScene = pending
    let finishRepair!: (result: boolean) => void
    const repair = new Promise<boolean>(resolve => {
      finishRepair = resolve
    })
    let finishFraming!: () => void
    const framing = new Promise<void>(resolve => {
      finishFraming = resolve
    })
    const observed = internals.observeInitialScene(
      pending,
      'model-space',
      true,
      repair,
      framing
    )
    expect(manager.events.initialSceneReady.dispatch).not.toHaveBeenCalled()
    finishRepair(true)
    await new Promise(resolve => setTimeout(resolve, 0))
    expect(view.isDirty).toBe(false)
    finishFraming()
    await new Promise(resolve => setTimeout(resolve, 0))
    expect(view.isDirty).toBe(true)
    expect(manager.events.initialSceneReady.dispatch).not.toHaveBeenCalled()
    view.sceneRenderCount++
    view.isDirty = false
    await observed
    expect(manager.events.initialSceneReady.dispatch).toHaveBeenCalledWith({
      doc: manager.curDocument,
      mode: AcEdOpenMode.Read,
      operationId: 7,
      recoveredPartialContent: true,
      partialGeometry: true
    })
  })

  it('does not report readiness after the open is cancelled', async () => {
    const manager = AcApDocManager.createInstance({ simpleUi: false })!
    const database = manager.curDocument.database
    const pending = {
      doc: manager.curDocument,
      database,
      view: {
        renderer: { context: { database } },
        activeLayoutBtrId: 'model-space'
      },
      mode: AcEdOpenMode.Read,
      operationId: 8,
      geometryFailures: 0,
      abort: new AbortController(),
      settled: Promise.resolve(),
      settle: jest.fn()
    }
    const internals = manager as unknown as {
      _pendingOpenScene: typeof pending
      observeInitialScene: (
        operation: typeof pending,
        layoutId: string,
        recovered: boolean,
        repair: Promise<boolean>,
        framing: Promise<void>
      ) => Promise<void>
      cancelOpenScene: (reason: 'superseded') => void
    }
    internals._pendingOpenScene = pending
    const observed = internals.observeInitialScene(
      pending,
      'model-space',
      false,
      new Promise(() => undefined),
      Promise.resolve()
    )
    internals.cancelOpenScene('superseded')
    await observed
    expect(manager.events.openCancelled.dispatch).toHaveBeenCalledWith({
      doc: manager.curDocument,
      mode: AcEdOpenMode.Read,
      operationId: 8,
      reason: 'superseded'
    })
    expect(manager.events.initialSceneReady.dispatch).not.toHaveBeenCalled()
  })

  it('cancels a pending initial scene when its layout changes', async () => {
    const manager = AcApDocManager.createInstance({ simpleUi: false })!
    const database = manager.curDocument.database
    const view = {
      renderer: { context: { database } },
      activeLayoutBtrId: 'model-space'
    }
    const pending = {
      doc: manager.curDocument,
      database,
      view,
      mode: AcEdOpenMode.Read,
      operationId: 10,
      geometryFailures: 0,
      abort: new AbortController(),
      settled: Promise.resolve(),
      settle: jest.fn()
    }
    const internals = manager as unknown as {
      _pendingOpenScene: typeof pending
      observeInitialScene: (
        operation: typeof pending,
        layoutId: string,
        recovered: boolean,
        repair: Promise<boolean>,
        framing: Promise<void>
      ) => Promise<void>
    }
    internals._pendingOpenScene = pending
    const observed = internals.observeInitialScene(
      pending,
      'model-space',
      false,
      new Promise(() => undefined),
      Promise.resolve()
    )
    view.activeLayoutBtrId = 'paper-space'
    await observed
    expect(manager.events.openCancelled.dispatch).toHaveBeenCalledWith({
      doc: manager.curDocument,
      mode: AcEdOpenMode.Read,
      operationId: 10,
      reason: 'view-changed'
    })
    expect(manager.events.initialSceneReady.dispatch).not.toHaveBeenCalled()
  })

  it('fails and releases the open when scene preparation times out', async () => {
    jest.useFakeTimers()
    try {
      const manager = AcApDocManager.createInstance({ simpleUi: false })!
      const database = manager.curDocument.database
      const pending = {
        doc: manager.curDocument,
        database,
        view: {
          renderer: { context: { database } },
          activeLayoutBtrId: 'model-space'
        },
        mode: AcEdOpenMode.Read,
        operationId: 11,
        geometryFailures: 0,
        abort: new AbortController(),
        settled: Promise.resolve(),
        settle: jest.fn()
      }
      const internals = manager as unknown as {
        _pendingOpenScene: typeof pending
        observeInitialScene: (
          operation: typeof pending,
          layoutId: string,
          recovered: boolean,
          repair: Promise<boolean>,
          framing: Promise<void>
        ) => Promise<void>
      }
      internals._pendingOpenScene = pending
      const observed = internals.observeInitialScene(
        pending,
        'model-space',
        false,
        new Promise(() => undefined),
        Promise.resolve()
      )
      await jest.advanceTimersByTimeAsync(120_000)
      await observed
      expect(manager.events.openFailed.dispatch).toHaveBeenCalledWith({
        doc: manager.curDocument,
        mode: AcEdOpenMode.Read,
        operationId: 11,
        phase: 'timeout',
        error: undefined
      })
      expect(pending.settle).toHaveBeenCalledTimes(1)
      expect(manager.events.initialSceneReady.dispatch).not.toHaveBeenCalled()
    } finally {
      jest.useRealTimers()
    }
  })

  it('fails quickly when the canvas stays at zero size and releases the queue', async () => {
    jest.useFakeTimers()
    const manager = AcApDocManager.createInstance({ simpleUi: false })!
    const database = manager.curDocument.database
    let settle!: () => void
    const settled = new Promise<void>(resolve => {
      settle = resolve
    })
    const pending = {
      doc: manager.curDocument,
      database,
      view: {
        renderer: { context: { database } },
        activeLayoutBtrId: 'model-space',
        sceneRenderCount: 0,
        sceneRenderFailureCount: 0,
        entityGeometryFailureCount: 0,
        isProcessingEntities: false,
        isDirty: false,
        width: 0,
        height: 0
      },
      mode: AcEdOpenMode.Read,
      operationId: 12,
      geometryFailures: 0,
      abort: new AbortController(),
      settled,
      settle: jest.fn(() => settle())
    }
    const internals = manager as unknown as {
      _pendingOpenScene?: typeof pending
      observeInitialScene: (
        operation: typeof pending,
        layoutId: string,
        recovered: boolean,
        repair: Promise<boolean>,
        framing: Promise<void>
      ) => Promise<void>
      enqueueOpen: <T>(open: () => Promise<T>) => Promise<T>
    }
    const first = internals.enqueueOpen(async () => {
      internals._pendingOpenScene = pending
      void internals.observeInitialScene(
        pending,
        'model-space',
        false,
        Promise.resolve(true),
        Promise.resolve()
      )
      return true
    })
    const secondOpen = jest.fn(async () => true)
    const second = internals.enqueueOpen(secondOpen)
    await expect(first).resolves.toBe(true)
    await Promise.resolve()
    expect(secondOpen).not.toHaveBeenCalled()
    // Flush the readiness poll loop and the zero-size grace period together.
    await jest.advanceTimersByTimeAsync(5_100)
    await expect(second).resolves.toBe(true)
    expect(manager.events.openFailed.dispatch).toHaveBeenCalledWith({
      doc: manager.curDocument,
      mode: AcEdOpenMode.Read,
      operationId: 12,
      phase: 'timeout',
      error: undefined
    })
    expect(secondOpen).toHaveBeenCalledTimes(1)
    expect(manager.events.initialSceneReady.dispatch).not.toHaveBeenCalled()
  }, 15_000)

  it('keeps observing when another session is active but the open view is unchanged', async () => {
    const manager = AcApDocManager.createInstance({ simpleUi: false })!
    const database = manager.curDocument.database
    const view = {
      renderer: { context: { database } },
      activeLayoutBtrId: 'model-space',
      sceneRenderCount: 0,
      sceneRenderFailureCount: 0,
      entityGeometryFailureCount: 0,
      isProcessingEntities: false,
      isDirty: false,
      width: 640,
      height: 480
    }
    const pending = {
      doc: manager.curDocument,
      database,
      view,
      mode: AcEdOpenMode.Read,
      operationId: 13,
      geometryFailures: 0,
      abort: new AbortController(),
      settled: Promise.resolve(),
      settle: jest.fn()
    }
    const internals = manager as unknown as {
      _pendingOpenScene: typeof pending
      _activeSession: { doc: { database: unknown } }
      observeInitialScene: (
        operation: typeof pending,
        layoutId: string,
        recovered: boolean,
        repair: Promise<boolean>,
        framing: Promise<void>
      ) => Promise<void>
    }
    internals._pendingOpenScene = pending
    const openedDoc = pending.doc
    // Simulate a split-view host where another session remains the active tab.
    internals._activeSession = { doc: { database: {} } }
    const observed = internals.observeInitialScene(
      pending,
      'model-space',
      false,
      Promise.resolve(true),
      Promise.resolve()
    )
    await new Promise(resolve => setTimeout(resolve, 0))
    view.sceneRenderCount++
    view.isDirty = false
    await new Promise(resolve => setTimeout(resolve, 20))
    await observed
    expect(manager.events.openCancelled.dispatch).not.toHaveBeenCalled()
    expect(manager.events.initialSceneReady.dispatch).toHaveBeenCalledWith({
      doc: openedDoc,
      mode: AcEdOpenMode.Read,
      operationId: 13,
      recoveredPartialContent: false,
      partialGeometry: false
    })
  })

  it('reports a render failure instead of scene readiness', async () => {
    const manager = AcApDocManager.createInstance({ simpleUi: false })!
    const database = manager.curDocument.database
    const view = {
      renderer: { context: { database } },
      activeLayoutBtrId: 'model-space',
      sceneRenderCount: 0,
      sceneRenderFailureCount: 0,
      isProcessingEntities: false,
      isDirty: false,
      width: 640,
      height: 480
    }
    const pending = {
      doc: manager.curDocument,
      database,
      view,
      mode: AcEdOpenMode.Read,
      operationId: 9,
      geometryFailures: 0,
      abort: new AbortController(),
      settled: Promise.resolve(),
      settle: jest.fn()
    }
    const internals = manager as unknown as {
      _pendingOpenScene: typeof pending
      observeInitialScene: (
        operation: typeof pending,
        layoutId: string,
        recovered: boolean,
        repair: Promise<boolean>,
        framing: Promise<void>
      ) => Promise<void>
    }
    internals._pendingOpenScene = pending
    const observed = internals.observeInitialScene(
      pending,
      'model-space',
      false,
      Promise.resolve(true),
      Promise.resolve()
    )
    await new Promise(resolve => setTimeout(resolve, 0))
    view.sceneRenderFailureCount++
    await new Promise(resolve => setTimeout(resolve, 20))
    await observed
    expect(manager.events.openFailed.dispatch).toHaveBeenCalledWith({
      doc: manager.curDocument,
      mode: AcEdOpenMode.Read,
      operationId: 9,
      phase: 'render',
      error: undefined
    })
    expect(manager.events.initialSceneReady.dispatch).not.toHaveBeenCalled()
  })

  it.each([
    [true, false],
    [false, true]
  ])(
    'reports a successful or recovered read before layout healing',
    (success, recovered) => {
      const manager = AcApDocManager.createInstance({ simpleUi: false })!
      const internals = manager as unknown as {
        hasRecoverablePartialContent: () => boolean
        onBeforeOpenDocument: (
          options: { mode: AcEdOpenMode },
          replaceCurrent: boolean,
          preloadPresetFonts: boolean
        ) => number
        onAfterOpenDocument: (
          success: boolean,
          options: { mode: AcEdOpenMode },
          operationId: number
        ) => void
      }
      const options = { mode: AcEdOpenMode.Read }
      const operationId = internals.onBeforeOpenDocument(options, false, false)
      internals.hasRecoverablePartialContent = jest.fn(() => recovered)
      const stop = new Error('stop after layout healing begins')
      const heal = jest
        .spyOn(layoutHealing, 'acapHealModelLayoutLink')
        .mockImplementation(() => {
          throw stop
        })
      try {
        expect(() =>
          internals.onAfterOpenDocument(success, options, operationId)
        ).toThrow(stop)
        const dispatch = jest.mocked(manager.events.documentRead.dispatch)
        expect(dispatch).toHaveBeenCalledWith({
          doc: manager.curDocument,
          mode: options.mode,
          operationId,
          recoveredPartialContent: recovered
        })
        expect(manager.events.documentToBeOpened.dispatch).toHaveBeenCalledWith(
          {
            doc: manager.curDocument,
            mode: options.mode,
            operationId
          }
        )
        expect(dispatch.mock.invocationCallOrder[0]).toBeLessThan(
          heal.mock.invocationCallOrder[0]
        )
      } finally {
        heal.mockRestore()
      }
    }
  )

  it('keeps the captured operationId when a later open resets progress', () => {
    const manager = AcApDocManager.createInstance({ simpleUi: false })!
    const internals = manager as unknown as {
      onBeforeOpenDocument: (
        options: { mode: AcEdOpenMode },
        replaceCurrent: boolean,
        preloadPresetFonts: boolean
      ) => number
      onAfterOpenDocument: (
        success: boolean,
        options: { mode: AcEdOpenMode },
        operationId: number
      ) => void
      _openFileProgress: {
        operationId: number
        reset: (database?: unknown) => number
      }
    }
    const options = { mode: AcEdOpenMode.Read }
    const firstOperationId = internals.onBeforeOpenDocument(
      options,
      false,
      false
    )
    // A later open advances the controller id without finishing the first open.
    const secondOperationId = internals._openFileProgress.reset(
      manager.curDocument.database
    )
    expect(secondOperationId).not.toBe(firstOperationId)
    expect(internals._openFileProgress.operationId).toBe(secondOperationId)

    const stop = new Error('stop after layout healing begins')
    const heal = jest
      .spyOn(layoutHealing, 'acapHealModelLayoutLink')
      .mockImplementation(() => {
        throw stop
      })
    try {
      expect(() =>
        internals.onAfterOpenDocument(true, options, firstOperationId)
      ).toThrow(stop)
      expect(
        jest.mocked(manager.events.documentRead.dispatch)
      ).toHaveBeenCalledWith({
        doc: manager.curDocument,
        mode: options.mode,
        operationId: firstOperationId,
        recoveredPartialContent: false
      })
      expect(
        jest.mocked(manager.events.documentActivated.dispatch)
      ).not.toHaveBeenCalled()
    } finally {
      heal.mockRestore()
    }
  })

  it('does not report a read when the open fails without recoverable content', () => {
    const manager = AcApDocManager.createInstance({ simpleUi: false })!
    const internals = manager as unknown as {
      hasRecoverablePartialContent: () => boolean
      onAfterOpenDocument: (success: boolean) => void
    }
    internals.hasRecoverablePartialContent = jest.fn(() => false)
    manager.curView.endProgressiveOpenFit = jest.fn()
    manager.regen = jest.fn()
    internals.onAfterOpenDocument(false)
    expect(manager.events.documentRead.dispatch).not.toHaveBeenCalled()
  })

  it('logs a failed listener and continues to layout healing', () => {
    const manager = AcApDocManager.createInstance({ simpleUi: false })!
    const internals = manager as unknown as {
      onAfterOpenDocument: (success: boolean) => void
    }
    const listenerError = new Error('host listener failed')
    jest
      .mocked(manager.events.documentRead.dispatch)
      .mockImplementationOnce(() => {
        throw listenerError
      })
    const stop = new Error('layout reached')
    const heal = jest
      .spyOn(layoutHealing, 'acapHealModelLayoutLink')
      .mockImplementation(() => {
        throw stop
      })
    try {
      expect(() => internals.onAfterOpenDocument(true)).toThrow(stop)
      expect(log.error).toHaveBeenCalledWith(
        '[AcApDocManager] Document read listener failed:',
        listenerError
      )
    } finally {
      heal.mockRestore()
    }
  })
})
