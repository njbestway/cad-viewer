import type { AcExHtmlLocale } from './AcExHtmlI18n.js'
import type { AcExHtmlViewerMode } from './AcExHtmlSnapshotTypes.js'

/** Explicit trust configuration for an embedded HTML viewer. */
export interface AcExHtmlHostBridgeConfig {
  /**
   * Exact HTTP(S) origin of the immediate parent, including any non-default
   * port. Wildcards, opaque origins, credentials, and URL paths are rejected.
   */
  parentOrigin: string
}

/** Channel and protocol version used by HTML viewer host messages. */
export const ACEX_HTML_HOST_BRIDGE_CHANNEL = 'mlightcad-html-viewer'
export const ACEX_HTML_HOST_BRIDGE_VERSION = 1

/** Navigation tools provided by the HTML viewer. */
export type AcExHtmlHostNavigation = 'select' | 'pan' | 'zoom-window'

/** Independently controllable HTML viewer chrome. */
export type AcExHtmlHostChrome =
  | 'main-toolbar'
  | 'shortcut-toolbar'
  | 'viewcube'

/** Interactive measurement tools provided by the HTML viewer. */
export type AcExHtmlHostMeasureMode =
  | 'distance'
  | 'continuous'
  | 'angle'
  | 'arc'
  | 'radius'
  | 'area'
  | 'coordinate'

/** Interactive markup tools provided by the HTML viewer. */
export type AcExHtmlHostMarkupMode =
  | 'cloud'
  | 'rect'
  | 'circle'
  | 'callout'
  | 'arrow'
  | 'text'
  | 'stamp'

/**
 * Allow-listed host operations. Drawing and file selection remain interactive
 * inside the viewer; import/export requests ask the user to confirm there.
 */
export type AcExHtmlHostCommand =
  | { type: 'get-state' }
  | { type: 'set-navigation'; mode: AcExHtmlHostNavigation }
  | { type: 'set-orbit'; enabled: boolean }
  | { type: 'set-chrome'; target: AcExHtmlHostChrome; visible: boolean }
  | { type: 'zoom'; mode: 'saved' | 'extents' | 'smart' }
  | {
      type: 'zoom'
      mode: 'in' | 'out'
      /** Zoom multiplier greater than one; defaults to 1.2. */
      step?: number
    }
  | { type: 'cancel' }
  | { type: 'layer-panel'; open: boolean }
  | { type: 'set-layer'; name: string; visible: boolean }
  | { type: 'set-all-layers'; visible: boolean }
  | { type: 'zoom-layer'; name: string }
  | { type: 'set-layout'; id: string }
  | { type: 'measure-mode'; mode: AcExHtmlHostMeasureMode }
  | { type: 'measure-panel'; open: boolean }
  | { type: 'measure-visible'; visible: boolean }
  | { type: 'measure-clear' }
  | { type: 'measure-import' }
  | { type: 'measure-export' }
  | { type: 'markup-mode'; mode: AcExHtmlHostMarkupMode }
  | { type: 'markup-panel'; open: boolean }
  | { type: 'markup-visible'; visible: boolean }
  | { type: 'markup-clear' }
  | { type: 'markup-import' }
  | { type: 'markup-export' }
  | { type: 'undo' }
  | { type: 'redo' }
  | { type: 'erase' }
  | { type: 'selection-color' }
  | { type: 'selection-text-height' }
  | { type: 'set-theme'; theme: 'dark' | 'light' }
  | { type: 'toggle-background' }
  /** Set an RGB override, or null to restore the natural layout background. */
  | { type: 'set-background'; color: string | null }
  | { type: 'set-locale'; locale: AcExHtmlLocale }
  | { type: 'set-simulated-mouse'; enabled: boolean }
  | { type: 'set-ortho'; enabled: boolean }
  | { type: 'polar-panel'; open: boolean }
  | { type: 'set-polar'; angle: number | null }

/** Current, serializable viewer state returned to the trusted parent. */
export interface AcExHtmlHostState {
  viewerMode: AcExHtmlViewerMode
  readiness: { geometry: boolean; osnap: boolean }
  exportLayouts: boolean
  activeLayoutId: string
  layouts: { id: string; name: string; isModelSpace: boolean }[]
  layers: { name: string; visible: boolean }[]
  layerPanelOpen: boolean
  navigation: AcExHtmlHostNavigation
  orbit: { available: boolean; active: boolean }
  chrome: {
    mainToolbar: boolean
    shortcutToolbar: boolean
    viewCube: { requested: boolean; effective: boolean }
  }
  camera: { centerX: number; centerY: number; zoom: number }
  measurement: {
    mode: AcExHtmlHostMeasureMode | null
    visible: boolean
    panelOpen: boolean
  } | null
  markup: {
    mode: AcExHtmlHostMarkupMode | null
    visible: boolean
    panelOpen: boolean
  } | null
  history: { canUndo: boolean; canRedo: boolean; canErase: boolean }
  settings: {
    theme: 'dark' | 'light'
    locale: AcExHtmlLocale
    simulatedMouse: boolean
    backgroundSwapped: boolean
    /** Actual displayed RGB color, formatted as `#RRGGBB`. */
    backgroundColor: string
    /** Explicit RGB override, or null when following the layout background. */
    backgroundOverride: string | null
    ortho: boolean
    polar: boolean
    polarAngle: number | null
    polarPanelOpen: boolean
  }
}

/**
 * Current startup state. Command readiness means the bridge accepts requests,
 * not that every command can run. Initial scene readiness means the initial
 * layout's required geometry has loaded and a render has run, including for an
 * empty layout. It does not wait for other layouts, object-snap indexes, or
 * asynchronous textures. The state can later become gated or failed. The host
 * must keep the iframe renderable and sized beneath its loading overlay.
 */
export type AcExHtmlHostLifecycleState =
  | {
      stage: 'started' | 'command-ready' | 'initial-scene-ready'
      gate: null
      failure: null
    }
  | {
      stage: 'access-gate'
      gate: 'password' | 'locked' | 'expired' | 'package-source'
      failure: null
    }
  | {
      stage: 'failed'
      gate: null
      failure: 'startup' | 'geometry' | 'osnap'
    }

/** Messages sent by the embedding parent. */
export type AcExHtmlHostRequest =
  | {
      channel: typeof ACEX_HTML_HOST_BRIDGE_CHANNEL
      version: typeof ACEX_HTML_HOST_BRIDGE_VERSION
      type: 'hello'
    }
  | {
      channel: typeof ACEX_HTML_HOST_BRIDGE_CHANNEL
      version: typeof ACEX_HTML_HOST_BRIDGE_VERSION
      type: 'command'
      requestId: string
      command: AcExHtmlHostCommand
    }

/** Errors reported for a rejected or unsuccessful host command. */
export type AcExHtmlHostErrorCode =
  | 'invalid-message'
  | 'invalid-command'
  | 'unsupported'
  | 'not-ready'
  | 'busy'
  | 'access-blocked'
  | 'operation-failed'

/** Messages sent by the viewer to its trusted parent. */
export type AcExHtmlHostResponse =
  | {
      channel: typeof ACEX_HTML_HOST_BRIDGE_CHANNEL
      version: typeof ACEX_HTML_HOST_BRIDGE_VERSION
      type: 'lifecycle'
      state: AcExHtmlHostLifecycleState
    }
  | {
      channel: typeof ACEX_HTML_HOST_BRIDGE_CHANNEL
      version: typeof ACEX_HTML_HOST_BRIDGE_VERSION
      type: 'ready' | 'state-changed'
      state: AcExHtmlHostState
    }
  | {
      channel: typeof ACEX_HTML_HOST_BRIDGE_CHANNEL
      version: typeof ACEX_HTML_HOST_BRIDGE_VERSION
      type: 'result'
      requestId: string
      ok: true
      outcome: 'done' | 'awaiting-user'
      state: AcExHtmlHostState
    }
  | {
      channel: typeof ACEX_HTML_HOST_BRIDGE_CHANNEL
      version: typeof ACEX_HTML_HOST_BRIDGE_VERSION
      type: 'result'
      requestId: string
      ok: false
      error: { code: AcExHtmlHostErrorCode; message: string }
    }
  | {
      channel: typeof ACEX_HTML_HOST_BRIDGE_CHANNEL
      version: typeof ACEX_HTML_HOST_BRIDGE_VERSION
      type: 'error'
      error: { code: AcExHtmlHostErrorCode; message: string }
    }

/** Validates and canonicalizes the configured immediate-parent origin. */
export function acexHtmlNormalizeHostBridgeConfig(
  config: AcExHtmlHostBridgeConfig
): AcExHtmlHostBridgeConfig {
  if (
    !config ||
    typeof config.parentOrigin !== 'string' ||
    !/^https?:\/\/[^\\/?#@]+\/?$/i.test(config.parentOrigin) ||
    [...config.parentOrigin].some(character => character.charCodeAt(0) <= 32)
  ) {
    throw new Error('Host bridge requires an exact HTTP(S) parent origin')
  }
  let url: URL
  try {
    url = new URL(config.parentOrigin)
  } catch {
    throw new Error('Host bridge requires an exact HTTP(S) parent origin')
  }
  if (
    (url.protocol !== 'http:' && url.protocol !== 'https:') ||
    url.username !== '' ||
    url.password !== '' ||
    url.pathname !== '/' ||
    url.search !== '' ||
    url.hash !== '' ||
    url.origin === 'null'
  ) {
    throw new Error('Host bridge requires an exact HTTP(S) parent origin')
  }
  return { parentOrigin: url.origin }
}

/** Builds the optional, HTML-safe trusted-parent configuration element. */
export function acexHtmlBuildHostBridgeScript(
  config?: AcExHtmlHostBridgeConfig
): string {
  if (config === undefined) return ''
  const json = JSON.stringify(acexHtmlNormalizeHostBridgeConfig(config))
  return `  <script id="mlcad-host-bridge" type="application/json">${json.replace(
    /</g,
    '\\u003c'
  )}</script>\n`
}
