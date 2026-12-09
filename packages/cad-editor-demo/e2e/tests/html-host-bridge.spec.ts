import { readFileSync } from 'node:fs'
import { createServer, type Server } from 'node:http'

import { expect, type Page, test } from '@playwright/test'

import {
  ACEX_HTML_HOST_BRIDGE_CHANNEL,
  ACEX_HTML_HOST_BRIDGE_VERSION,
  ACEX_SNAPSHOT_VERSION,
  acexHtmlBuildAccessManifest,
  acexHtmlBuildPackage,
  acexHtmlEncodeSnapshot,
  type AcExHtmlHostCommand,
  type AcExHtmlHostLifecycleState,
  type AcExHtmlHostResponse,
  type AcExHtmlHostState,
  acexHtmlPackHtml,
  acexHtmlPackHtmlEmbeddedPackage,
  acexHtmlProtectEncodedSnapshot,
  type AcExHtmlSnapshot
} from '../../../cad-html-core/lib/index.js'

declare global {
  interface Window {
    bridgeMessages: AcExHtmlHostResponse[]
    pendingTestTexture?: boolean
    releaseTestTexture?: () => void
  }
}

test.use({ actionTimeout: 8000 })

type ServedFile = {
  contentType: string
  body: string | Uint8Array
}

let hostServer: Server
let viewerServer: Server
let otherHostServer: Server
let hostOrigin: string
let viewerOrigin: string
let otherHostOrigin: string
let paperChunkPath: string
let modelChunkPath: string
let delayedOsnapPath: string
let failedOsnapPath: string
let failedPaperOsnapPath: string
let delayedInitialChunkPath: string
let failedInitialChunkPath: string
let delayedViewportModelPath: string
let releaseDelayedChunk: (() => void) | null = null
let releaseFailedChunk: (() => void) | null = null
let releaseFailedOsnap: (() => void) | null = null
let releaseViewportModel: (() => void) | null = null
let viewerRuntime: string
let failPaperChunk = false
let failModelChunk = false
let serial = 0
const files = new Map<string, ServedFile>()

const runtimePath = new URL(
  '../../../cad-html-plugin/dist/viewer-runtime.iife.js',
  import.meta.url
)

function snapshot(
  viewerMode: 'view' | 'measure' = 'measure',
  exportLayouts = true
): AcExHtmlSnapshot {
  const model = {
    btrId: 'model',
    name: 'Model',
    isModelSpace: true,
    lineBatches: [
      {
        layer: '0',
        color: 0xffffff,
        offset: [0, 0, 0] as [number, number, number],
        positions: Float32Array.from([0, 0, 0, 100, 100, 0])
      },
      {
        layer: 'Walls',
        color: 0xff0000,
        offset: [0, 0, 0] as [number, number, number],
        positions: Float32Array.from([0, 100, 0, 100, 0, 0])
      }
    ],
    meshBatches: []
  }
  const paper = {
    btrId: 'paper',
    name: 'Layout 1',
    isModelSpace: false,
    lineBatches: [
      {
        layer: '0',
        color: 0xffffff,
        offset: [0, 0, 0] as [number, number, number],
        positions: Float32Array.from([0, 0, 0, 50, 50, 0])
      }
    ],
    meshBatches: []
  }
  return {
    version: ACEX_SNAPSHOT_VERSION,
    meta: {
      title: 'Bridge test',
      createdAt: '2026-01-01T00:00:00.000Z',
      extents: { minX: 0, minY: 0, maxX: 100, maxY: 100 },
      viewExtents: { minX: 0, minY: 0, maxX: 100, maxY: 100 },
      units: {
        insunits: 4,
        lunits: 2,
        luprec: 2,
        aunits: 0,
        auprec: 0,
        measurement: 1,
        ltscale: 1,
        angbase: 0,
        angdir: 0
      },
      background: 0,
      viewerMode,
      exportLayouts
    },
    layers: [
      { name: '0', color: 0xffffff, visible: true },
      { name: 'Walls', color: 0xff0000, visible: true }
    ],
    layouts: exportLayouts ? [model, paper] : [model],
    activeLayoutBtrId: 'model'
  }
}

async function listen(server: Server): Promise<string> {
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve))
  const address = server.address()
  if (!address || typeof address === 'string') {
    throw new Error('HTTP server did not start')
  }
  return `http://127.0.0.1:${address.port}`
}

function hostPage(url: string): string {
  const params = new URL(url, hostOrigin).searchParams
  const viewer = params.get('viewer') ?? 'measure.html'
  const toolbar = params.get('toolbar') === 'native' ? '' : '?toolbar=host'
  return `<!doctype html>
<iframe id="viewer" src="${viewerOrigin}/${viewer}${toolbar}" style="width:800px;height:600px"></iframe>
<script>
window.bridgeMessages = []
window.addEventListener('message', event => {
  const frame = document.getElementById('viewer')
  if (event.source === frame.contentWindow && event.origin === ${JSON.stringify(viewerOrigin)}) {
    window.bridgeMessages.push(event.data)
  }
})
</script>`
}

test.beforeAll(async () => {
  hostServer = createServer((request, response) => {
    response.setHeader('content-type', 'text/html')
    response.end(hostPage(request.url ?? '/'))
  })
  otherHostServer = createServer((request, response) => {
    response.setHeader('content-type', 'text/html')
    response.end(hostPage(request.url ?? '/'))
  })
  viewerServer = createServer((request, response) => {
    const path = new URL(request.url ?? '/', viewerOrigin).pathname
    const file = files.get(path)
    if (!file) {
      response.writeHead(404).end()
      return
    }
    response.setHeader('content-type', file.contentType)
    if (path === paperChunkPath && failPaperChunk) {
      response.writeHead(503).end('Unavailable')
    } else if (path === modelChunkPath && failModelChunk) {
      response.writeHead(503).end('Unavailable')
    } else if (path === failedPaperOsnapPath) {
      response.writeHead(503).end('Unavailable')
    } else if (path === delayedViewportModelPath) {
      releaseViewportModel = () => {
        response.end(file.body)
        releaseViewportModel = null
      }
    } else if (path === failedOsnapPath) {
      releaseFailedOsnap = () => {
        response.writeHead(503).end('Unavailable')
        releaseFailedOsnap = null
      }
    } else if (path === failedInitialChunkPath) {
      releaseFailedChunk = () => {
        response.writeHead(503).end('Unavailable')
        releaseFailedChunk = null
      }
    } else if (path === delayedInitialChunkPath) {
      releaseDelayedChunk = () => {
        response.end(file.body)
        releaseDelayedChunk = null
      }
    } else if (path === delayedOsnapPath) {
      setTimeout(() => response.end(file.body), 3000)
    } else if (path === paperChunkPath) {
      setTimeout(() => response.end(file.body), 800)
    } else {
      response.end(file.body)
    }
  })
  hostOrigin = await listen(hostServer)
  viewerOrigin = await listen(viewerServer)
  otherHostOrigin = await listen(otherHostServer)

  viewerRuntime = readFileSync(runtimePath, 'utf8')
  const hostBridge = { parentOrigin: hostOrigin }
  const html = (path: string, body: string) => {
    files.set(path, { contentType: 'text/html', body })
  }
  html(
    '/measure.html',
    acexHtmlPackHtml(snapshot(), { viewerRuntime, hostBridge })
  )
  const spaceSnapshot = snapshot()
  spaceSnapshot.meta.backgroundMode = 'space'
  spaceSnapshot.layouts[1]!.lineBatches[0]!.color = 0x000000
  html(
    '/space.html',
    acexHtmlPackHtml(spaceSnapshot, { viewerRuntime, hostBridge })
  )
  const orbitSnapshot = snapshot()
  orbitSnapshot.meta.enable3DNavigation = true
  orbitSnapshot.layouts[0]!.lineBatches[0]!.positions = Float32Array.from([
    0, 0, 0, 10, 10, 50
  ])
  orbitSnapshot.layouts[0]!.lineBatches[1]!.positions = Float32Array.from([
    80, 80, 0, 100, 100, 50
  ])
  html(
    '/orbit.html',
    acexHtmlPackHtml(orbitSnapshot, { viewerRuntime, hostBridge })
  )
  html(
    '/view.html',
    acexHtmlPackHtml(snapshot('view', false), { viewerRuntime, hostBridge })
  )
  html('/standalone.html', acexHtmlPackHtml(snapshot(), { viewerRuntime }))
  html(
    '/embedded.html',
    await acexHtmlPackHtmlEmbeddedPackage(snapshot(), {
      viewerRuntime,
      hostBridge
    })
  )
  const protectedSnapshot = await acexHtmlProtectEncodedSnapshot(
    acexHtmlEncodeSnapshot(snapshot()),
    { expiresAt: null, password: 'bridge-test-password' }
  )
  html(
    '/protected.html',
    acexHtmlPackHtml(snapshot(), {
      viewerRuntime,
      hostBridge,
      encoded: protectedSnapshot.encoded,
      accessManifest: protectedSnapshot.manifest
    })
  )
  const noLayout = snapshot('view', false)
  noLayout.layouts = []
  html(
    '/no-layout.html',
    acexHtmlPackHtml(noLayout, { viewerRuntime, hostBridge })
  )
  const empty = snapshot('view', false)
  empty.layouts[0]!.lineBatches = []
  html('/empty.html', acexHtmlPackHtml(empty, { viewerRuntime, hostBridge }))
  const emptyPackage = acexHtmlBuildPackage(empty, {
    viewerRuntime,
    hostBridge
  })
  for (const file of emptyPackage.files) {
    files.set(`/empty-package/${file.path}`, {
      contentType: file.path.endsWith('.html')
        ? 'text/html'
        : file.path.endsWith('.json')
          ? 'application/json'
          : 'application/octet-stream',
      body: file.bytes
    })
  }
  html(
    '/expired.html',
    acexHtmlPackHtml(snapshot(), {
      viewerRuntime,
      hostBridge,
      accessManifest: acexHtmlBuildAccessManifest({
        expiresAt: Date.now() - 10_000
      })
    })
  )
  const textured = snapshot('view', false)
  textured.layouts[0]!.meshBatches.push({
    layer: '0',
    color: 0xffffff,
    offset: [0, 0, 0],
    positions: Float32Array.from([0, 0, 0, 100, 0, 0, 0, 100, 0]),
    indices: Uint32Array.from([0, 1, 2]),
    uvs: Float32Array.from([0, 0, 1, 0, 0, 1]),
    texture: {
      mimeType: 'image/png',
      bytes: Uint8Array.from(
        Buffer.from(
          'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScLttAAAAABJRU5ErkJggg==',
          'base64'
        )
      )
    }
  })
  html(
    '/textured.html',
    acexHtmlPackHtml(textured, { viewerRuntime, hostBridge })
  )
  const pkg = acexHtmlBuildPackage(snapshot('view'), {
    viewerRuntime,
    hostBridge
  })
  for (const file of pkg.files) {
    files.set(`/multi/${file.path}`, {
      contentType: file.path.endsWith('.html')
        ? 'text/html'
        : file.path.endsWith('.json')
          ? 'application/json'
          : 'application/octet-stream',
      body: file.bytes
    })
    if (file.path === 'viewer.html') {
      files.set('/missing/viewer.html', {
        contentType: 'text/html',
        body: file.bytes
      })
    }
  }
  const paperChunk = pkg.manifest.chunks.find(
    chunk => chunk.layoutBtrId === 'paper'
  )
  if (!paperChunk) throw new Error('Missing paper-space chunk')
  paperChunkPath = `/multi/${paperChunk.href}`
  const modelChunk = pkg.manifest.chunks.find(
    chunk => chunk.layoutBtrId === 'model'
  )
  if (!modelChunk) throw new Error('Missing model-space chunk')
  modelChunkPath = `/multi/${modelChunk.href}`
  for (const prefix of ['bad-ref', 'bad-layout', 'bad-content']) {
    for (const file of pkg.files) {
      files.set(`/${prefix}/${file.path}`, {
        contentType: file.path.endsWith('.html')
          ? 'text/html'
          : file.path.endsWith('.json')
            ? 'application/json'
            : 'application/octet-stream',
        body: file.bytes
      })
    }
  }
  const missingReferenceManifest = structuredClone(pkg.manifest)
  missingReferenceManifest.layouts
    .find(item => item.btrId === 'model')!
    .chunkIds.push('missing-chunk')
  files.set('/bad-ref/drawing.acex.json', {
    contentType: 'application/json',
    body: JSON.stringify(missingReferenceManifest)
  })
  const mismatchedReferenceManifest = structuredClone(pkg.manifest)
  mismatchedReferenceManifest.layouts
    .find(item => item.btrId === 'model')!
    .chunkIds.push(paperChunk.id)
  files.set('/bad-layout/drawing.acex.json', {
    contentType: 'application/json',
    body: JSON.stringify(mismatchedReferenceManifest)
  })
  const mismatchedContentManifest = structuredClone(pkg.manifest)
  mismatchedContentManifest.chunks.find(
    chunk => chunk.layoutBtrId === 'model'
  )!.href = paperChunk.href
  files.set('/bad-content/drawing.acex.json', {
    contentType: 'application/json',
    body: JSON.stringify(mismatchedContentManifest)
  })

  const slowSnapshot = snapshot()
  slowSnapshot.layouts[0]!.osnap = {
    primitives: [
      { kind: 'circle', layer: '0', cx: 50, cy: 50, r: 10, normalSign: 1 }
    ]
  }
  slowSnapshot.layouts[1]!.osnap = {
    primitives: [
      { kind: 'circle', layer: '0', cx: 25, cy: 25, r: 5, normalSign: 1 }
    ]
  }
  const slowPackage = acexHtmlBuildPackage(slowSnapshot, {
    viewerRuntime,
    hostBridge
  })
  for (const prefix of [
    'slow',
    'osnap-failure',
    'layout-osnap-failure',
    'bad-osnap-ref',
    'bad-osnap-layout'
  ]) {
    for (const file of slowPackage.files) {
      files.set(`/${prefix}/${file.path}`, {
        contentType: file.path.endsWith('.html')
          ? 'text/html'
          : file.path.endsWith('.json')
            ? 'application/json'
            : 'application/octet-stream',
        body: file.bytes
      })
    }
  }
  const osnapChunk = slowPackage.manifest.osnapChunks?.find(
    chunk => chunk.layoutBtrId === 'model'
  )
  if (!osnapChunk) throw new Error('Missing model-space OSNAP chunk')
  delayedOsnapPath = `/slow/${osnapChunk.href}`
  failedOsnapPath = `/osnap-failure/${osnapChunk.href}`
  const paperOsnapChunk = slowPackage.manifest.osnapChunks?.find(
    chunk => chunk.layoutBtrId === 'paper'
  )
  if (!paperOsnapChunk) throw new Error('Missing paper-space OSNAP chunk')
  failedPaperOsnapPath = `/layout-osnap-failure/${paperOsnapChunk.href}`
  const missingOsnapManifest = structuredClone(slowPackage.manifest)
  missingOsnapManifest.layouts
    .find(item => item.btrId === 'model')!
    .osnapChunkIds!.push('missing-osnap')
  files.set('/bad-osnap-ref/drawing.acex.json', {
    contentType: 'application/json',
    body: JSON.stringify(missingOsnapManifest)
  })
  const mismatchedOsnapManifest = structuredClone(slowPackage.manifest)
  mismatchedOsnapManifest.layouts
    .find(item => item.btrId === 'model')!
    .osnapChunkIds!.push(paperOsnapChunk.id)
  files.set('/bad-osnap-layout/drawing.acex.json', {
    contentType: 'application/json',
    body: JSON.stringify(mismatchedOsnapManifest)
  })

  const progressivePackage = acexHtmlBuildPackage(snapshot('view', false), {
    viewerRuntime,
    hostBridge,
    maxChunkBytes: 120
  })
  for (const prefix of ['progress', 'failure']) {
    for (const file of progressivePackage.files) {
      files.set(`/${prefix}/${file.path}`, {
        contentType: file.path.endsWith('.html')
          ? 'text/html'
          : file.path.endsWith('.json')
            ? 'application/json'
            : 'application/octet-stream',
        body: file.bytes
      })
    }
  }
  const modelChunks = progressivePackage.manifest.chunks.filter(
    chunk => chunk.layoutBtrId === 'model'
  )
  if (modelChunks.length < 2) throw new Error('Expected progressive chunks')
  delayedInitialChunkPath = `/progress/${modelChunks[1]!.href}`
  failedInitialChunkPath = `/failure/${modelChunks[1]!.href}`

  const paperSnapshot = snapshot('view')
  paperSnapshot.activeLayoutBtrId = 'paper'
  paperSnapshot.layouts[1]!.viewports = [
    {
      paper: { minX: 0, minY: 0, maxX: 50, maxY: 50 },
      model: { minX: 0, minY: 0, maxX: 100, maxY: 100 }
    }
  ]
  const paperPackage = acexHtmlBuildPackage(paperSnapshot, {
    viewerRuntime,
    hostBridge
  })
  for (const file of paperPackage.files) {
    files.set(`/viewport/${file.path}`, {
      contentType: file.path.endsWith('.html')
        ? 'text/html'
        : file.path.endsWith('.json')
          ? 'application/json'
          : 'application/octet-stream',
      body: file.bytes
    })
  }
  const viewportModelChunk = paperPackage.manifest.chunks.find(
    chunk => chunk.layoutBtrId === 'model'
  )
  if (!viewportModelChunk) throw new Error('Missing viewport model chunk')
  delayedViewportModelPath = `/viewport/${viewportModelChunk.href}`
})

test.afterAll(async () => {
  await Promise.all(
    [hostServer, viewerServer, otherHostServer].map(
      server => new Promise<void>(resolve => server.close(() => resolve()))
    )
  )
})

async function hello(page: Page) {
  await page.evaluate(
    ({ channel, version, origin }) => {
      const frame = document.querySelector<HTMLIFrameElement>('#viewer')
      if (!frame?.contentWindow) throw new Error('Missing viewer iframe')
      frame.contentWindow.postMessage(
        { channel, version, type: 'hello' },
        origin
      )
    },
    {
      channel: ACEX_HTML_HOST_BRIDGE_CHANNEL,
      version: ACEX_HTML_HOST_BRIDGE_VERSION,
      origin: viewerOrigin
    }
  )
}

async function lifecycle(
  page: Page
): Promise<AcExHtmlHostLifecycleState | null> {
  return page.evaluate(() => {
    const message = window.bridgeMessages
      .slice()
      .reverse()
      .find(item => item.type === 'lifecycle')
    return message?.type === 'lifecycle' ? message.state : null
  })
}

async function command(
  page: Page,
  operation: AcExHtmlHostCommand,
  requestId = `test-${++serial}`
): Promise<AcExHtmlHostResponse> {
  return page.evaluate(
    ({ channel, version, origin, operation, requestId }) =>
      new Promise<AcExHtmlHostResponse>((resolve, reject) => {
        const frame = document.querySelector<HTMLIFrameElement>('#viewer')
        if (!frame?.contentWindow) {
          reject(new Error('Missing viewer iframe'))
          return
        }
        const timeout = window.setTimeout(() => {
          window.removeEventListener('message', receive)
          reject(new Error(`Timed out waiting for ${requestId}`))
        }, 12_000)
        const receive = (event: MessageEvent<AcExHtmlHostResponse>) => {
          if (
            event.source !== frame.contentWindow ||
            event.origin !== origin ||
            event.data?.channel !== channel ||
            event.data.type !== 'result' ||
            event.data.requestId !== requestId
          ) {
            return
          }
          clearTimeout(timeout)
          window.removeEventListener('message', receive)
          resolve(event.data)
        }
        window.addEventListener('message', receive)
        frame.contentWindow.postMessage(
          { channel, version, type: 'command', requestId, command: operation },
          origin
        )
      }),
    {
      channel: ACEX_HTML_HOST_BRIDGE_CHANNEL,
      version: ACEX_HTML_HOST_BRIDGE_VERSION,
      origin: viewerOrigin,
      operation,
      requestId
    }
  )
}

function success(response: AcExHtmlHostResponse): AcExHtmlHostState {
  if (response.type !== 'result' || !response.ok) {
    throw new Error(`Unexpected host response: ${JSON.stringify(response)}`)
  }
  return response.state
}

async function openHost(
  page: Page,
  viewer = 'measure.html',
  nativeToolbar = false
) {
  const toolbar = nativeToolbar ? '&toolbar=native' : ''
  await page.goto(`${hostOrigin}/?viewer=${viewer}${toolbar}`)
  await expect(
    page.frameLocator('#viewer').locator('#mlcad-canvas-host canvas')
  ).toBeVisible()
  await hello(page)
  await expect
    .poll(async () => {
      const response = await command(page, { type: 'get-state' })
      return success(response).readiness
    })
    .toEqual({ geometry: true, osnap: true })
}

test('keeps hosted exports 2D-only unless 3D navigation is enabled', async ({
  page
}) => {
  await openHost(page, 'measure.html', true)
  const viewer = page.frameLocator('#viewer')
  await expect(viewer.locator('[data-toolbar-item-id="orbit-3d"]')).toHaveCount(
    0
  )
  await expect(viewer.locator('.ml-viewcube-compass')).toHaveCount(0)
})

test('combines host controls with opt-in 3D navigation', async ({ page }) => {
  await openHost(page, 'orbit.html', true)
  const viewer = page.frameLocator('#viewer')
  const orbitButton = viewer.locator('[data-toolbar-item-id="orbit-3d"]')
  const cube = viewer.locator('.ml-viewcube-compass')
  const canvas = viewer.locator('#mlcad-canvas-host canvas')

  await expect(cube).toBeVisible()
  await orbitButton.click()
  await expect(orbitButton).toHaveAttribute('aria-label', '2D View')

  let state = success(await command(page, { type: 'get-state' }))
  const beforeWheel = state.camera.zoom
  await page.evaluate(() => {
    window.bridgeMessages.length = 0
  })
  const bounds = await canvas.boundingBox()
  if (!bounds) throw new Error('Canvas bounds unavailable')
  await page.mouse.move(
    bounds.x + bounds.width / 2,
    bounds.y + bounds.height / 2
  )
  await page.mouse.wheel(0, -100)
  await expect
    .poll(() =>
      page.evaluate(
        previous =>
          window.bridgeMessages.some(
            message =>
              message.type === 'state-changed' &&
              message.state.camera.zoom !== previous
          ),
        beforeWheel
      )
    )
    .toBe(true)
  state = success(await command(page, { type: 'get-state' }))
  expect(state.camera.zoom).not.toBe(beforeWheel)

  const beforeZoom = state.camera.zoom
  const beforeZoomImage = await canvas.screenshot()
  state = success(await command(page, { type: 'zoom', mode: 'in' }))
  expect(state.camera.zoom).toBeGreaterThan(beforeZoom)
  expect((await canvas.screenshot()).equals(beforeZoomImage)).toBe(false)

  const beforeLayerZoom = state.camera.zoom
  state = success(await command(page, { type: 'zoom-layer', name: '0' }))
  expect(state.camera.zoom).toBeGreaterThan(beforeLayerZoom)
  expect(state.camera.centerX).toBeCloseTo(5)
  expect(state.camera.centerY).toBeCloseTo(5)

  await command(page, { type: 'set-navigation', mode: 'pan' })
  await expect(orbitButton).toHaveAttribute('aria-label', '2D View')
  state = success(
    await command(page, { type: 'set-navigation', mode: 'select' })
  )
  expect(state.navigation).toBe('select')
  await expect(orbitButton).toHaveAttribute('aria-label', '3D Orbit')

  await orbitButton.click()
  await command(page, { type: 'measure-mode', mode: 'distance' })
  await expect(viewer.locator('#mlcad-measure-overlays')).not.toBeHidden()
  await viewer.getByRole('button', { name: 'Got it' }).click()
  await command(page, { type: 'cancel' })
  await expect(orbitButton).toHaveAttribute('aria-label', '3D Orbit')

  await orbitButton.click()
  await command(page, { type: 'markup-mode', mode: 'arrow' })
  await expect(viewer.locator('#mlcad-markup-overlays')).not.toBeHidden()
  await command(page, { type: 'cancel' })
  await expect(orbitButton).toHaveAttribute('aria-label', '3D Orbit')

  await orbitButton.click()
  state = success(await command(page, { type: 'set-layout', id: 'paper' }))
  expect(state.activeLayoutId).toBe('paper')
  await expect(cube).toBeHidden()
  await expect(orbitButton).toBeDisabled()
  state = success(await command(page, { type: 'set-layout', id: 'model' }))
  expect(state.activeLayoutId).toBe('model')
  await expect(cube).toBeVisible()
  await expect(orbitButton).toHaveAttribute('aria-label', '3D Orbit')
})

test('host controls reuse viewer actions and leave drawing and file dialogs in the iframe', async ({
  page
}) => {
  await openHost(page)
  const viewer = page.frameLocator('#viewer')
  await expect(viewer.locator('#mlcad-toolbar')).toBeHidden()
  await expect(viewer.locator('.ml-ui-shortcut-toolbar-shell')).toHaveCount(0)

  let state = success(
    await command(page, { type: 'set-layer', name: 'Walls', visible: false })
  )
  expect(state.layers.find(layer => layer.name === 'Walls')?.visible).toBe(
    false
  )
  await command(page, { type: 'layer-panel', open: true })
  await expect(viewer.locator('#mlcad-layer-drawer')).toBeVisible()
  await expect(
    viewer
      .locator('.mlcad-layer-item')
      .filter({ hasText: 'Walls' })
      .locator('input')
  ).not.toBeChecked()
  await command(page, { type: 'set-all-layers', visible: true })
  await expect(
    viewer
      .locator('.mlcad-layer-item')
      .filter({ hasText: 'Walls' })
      .locator('input')
  ).toBeChecked()

  await command(page, { type: 'measure-panel', open: true })
  const distanceFilter = viewer.locator('[data-measure-filter="distance"]')
  await distanceFilter.click()
  await expect(distanceFilter).toHaveAttribute('aria-pressed', 'true')
  await command(page, { type: 'measure-panel', open: false })

  for (const mode of [
    'distance',
    'continuous',
    'angle',
    'arc',
    'radius',
    'area',
    'coordinate'
  ] as const) {
    state = success(await command(page, { type: 'measure-mode', mode }))
    expect(state.measurement?.mode).toBe(mode)
    if (mode === 'distance') {
      await viewer.getByRole('button', { name: 'Got it' }).click()
    }
  }
  for (const mode of [
    'cloud',
    'rect',
    'circle',
    'callout',
    'arrow',
    'text',
    'stamp'
  ] as const) {
    state = success(await command(page, { type: 'markup-mode', mode }))
    expect(state.markup?.mode).toBe(mode)
    expect(state.measurement?.mode).toBeNull()
  }
  await command(page, { type: 'cancel' })
  state = success(
    await command(page, { type: 'set-navigation', mode: 'select' })
  )
  expect(state.navigation).toBe('select')
  const zoomBefore = state.camera.zoom
  state = success(await command(page, { type: 'zoom', mode: 'in' }))
  expect(state.camera.zoom).toBeGreaterThan(zoomBefore)

  state = success(await command(page, { type: 'set-theme', theme: 'light' }))
  expect(state.settings.theme).toBe('light')
  state = success(await command(page, { type: 'set-locale', locale: 'ja' }))
  expect(state.settings.locale).toBe('ja')
  state = success(await command(page, { type: 'polar-panel', open: true }))
  expect(state.settings.polarPanelOpen).toBe(true)
  await viewer.locator('#mlcad-polar-angles [data-polar-ang="45"]').click()
  await expect
    .poll(
      async () =>
        success(await command(page, { type: 'get-state' })).settings.polarAngle
    )
    .toBe(45)
  await command(page, { type: 'polar-panel', open: false })
  state = success(await command(page, { type: 'set-polar', angle: 45 }))
  expect(state.settings.polar).toBe(true)
  expect(state.settings.polarAngle).toBe(45)
  state = success(await command(page, { type: 'set-ortho', enabled: true }))
  expect(state.settings.ortho).toBe(true)
  expect(state.settings.polar).toBe(false)
  state = success(
    await command(page, { type: 'set-simulated-mouse', enabled: false })
  )
  expect(state.settings.simulatedMouse).toBe(false)
  const background = state.settings.backgroundSwapped
  state = success(await command(page, { type: 'toggle-background' }))
  expect(state.settings.backgroundSwapped).toBe(!background)

  const fileResponse = await command(page, { type: 'measure-import' })
  expect(fileResponse).toMatchObject({ ok: true, outcome: 'awaiting-user' })
  const dialog = viewer.locator('dialog[open]')
  await expect(dialog).toBeVisible()
  expect(await command(page, { type: 'markup-export' })).toMatchObject({
    ok: false,
    error: { code: 'busy' }
  })
  const chooser = page.waitForEvent('filechooser')
  await dialog.locator('button').first().click()
  await (await chooser).setFiles([])
  await expect(dialog).toHaveCount(0)
})

test('keeps host-controlled drawers usable at phone widths', async ({
  page
}) => {
  await openHost(page)
  await page.locator('#viewer').evaluate(frame => {
    frame.style.width = '390px'
  })
  const viewer = page.frameLocator('#viewer')
  await expect
    .poll(() => viewer.locator('#mlcad-root').evaluate(() => window.innerWidth))
    .toBe(390)

  await command(page, { type: 'layer-panel', open: true })
  const wallVisibility = viewer
    .locator('.mlcad-layer-item')
    .filter({ hasText: 'Walls' })
    .locator('input')
  await wallVisibility.uncheck()
  expect(
    success(await command(page, { type: 'get-state' })).layers.find(
      layer => layer.name === 'Walls'
    )?.visible
  ).toBe(false)

  await command(page, { type: 'markup-panel', open: true })
  const search = viewer.locator('.mlcad-review-search')
  await search.fill('note')
  await expect(search).toHaveValue('note')

  await command(page, { type: 'measure-panel', open: true })
  const distanceFilter = viewer.locator('[data-measure-filter="distance"]')
  await distanceFilter.click()
  await expect(distanceFilter).toHaveAttribute('aria-pressed', 'true')
})

test('lets users draw and hosts undo, redo, and erase the resulting markup', async ({
  page
}) => {
  await openHost(page)
  const viewer = page.frameLocator('#viewer')
  const canvas = viewer.locator('#mlcad-canvas-host canvas')
  await command(page, { type: 'markup-mode', mode: 'arrow' })
  await viewer.getByRole('button', { name: 'Got it' }).click()
  await canvas.click({ position: { x: 200, y: 200 }, timeout: 5000 })
  await canvas.click({ position: { x: 350, y: 300 }, timeout: 5000 })
  await command(page, { type: 'markup-panel', open: true })
  const rows = viewer.locator('#mlcad-review-drawer tr[data-markup-id]')
  await expect(rows).toHaveCount(1)
  expect(success(await command(page, { type: 'undo' })).history.canRedo).toBe(
    true
  )
  await expect(rows).toHaveCount(0)
  await command(page, { type: 'redo' })
  await expect(rows).toHaveCount(1)
  await rows.first().click()
  expect(
    success(await command(page, { type: 'get-state' })).history.canErase
  ).toBe(true)
  const colorResponse = await command(page, { type: 'selection-color' })
  expect(colorResponse).toMatchObject({ ok: true, outcome: 'awaiting-user' })
  const colorDialog = viewer.locator('.ml-ui-aci-color-dialog')
  await expect(colorDialog).toBeVisible()
  await colorDialog.locator('.ml-ui-dialog-btn-secondary').click()
  await command(page, { type: 'erase' })
  await expect(rows).toHaveCount(0)

  await command(page, { type: 'markup-panel', open: false })
  await command(page, { type: 'measure-mode', mode: 'distance' })
  await canvas.click({ position: { x: 200, y: 200 }, timeout: 5000 })
  await canvas.click({ position: { x: 350, y: 300 }, timeout: 5000 })
  await command(page, { type: 'measure-panel', open: true })
  const measurements = viewer.locator(
    '#mlcad-measure-drawer tr[data-measure-id]'
  )
  await expect(measurements).toHaveCount(1)
  await command(page, { type: 'measure-clear' })
  await expect(measurements).toHaveCount(0)
})

test('rejects unauthorized origins and sibling windows without hiding viewer controls', async ({
  page
}) => {
  await page.goto(`${otherHostOrigin}/?viewer=measure.html`)
  const viewer = page.frameLocator('#viewer')
  await expect(viewer.locator('#mlcad-toolbar .ml-ex-ui-toolbar')).toBeVisible()
  await hello(page)
  await page.waitForTimeout(300)
  expect(await page.evaluate(() => window.bridgeMessages)).toEqual([])
  await expect(viewer.locator('#mlcad-toolbar .ml-ex-ui-toolbar')).toBeVisible()

  await page.goto(`${hostOrigin}/?viewer=measure.html&toolbar=native`)
  await expect(viewer.locator('#mlcad-toolbar .ml-ex-ui-toolbar')).toBeVisible()
  await page.evaluate(
    ({ channel, version, origin }) =>
      new Promise<void>(resolve => {
        const sibling = document.createElement('iframe')
        sibling.id = 'sibling'
        const message = {
          channel,
          version,
          type: 'command',
          requestId: 'sibling',
          command: { type: 'set-layer', name: 'Walls', visible: false }
        }
        sibling.srcdoc = `<script>parent.frames[0].postMessage(${JSON.stringify(message)}, ${JSON.stringify(origin)})</script>`
        sibling.addEventListener('load', () => resolve(), { once: true })
        document.body.appendChild(sibling)
      }),
    {
      channel: ACEX_HTML_HOST_BRIDGE_CHANNEL,
      version: ACEX_HTML_HOST_BRIDGE_VERSION,
      origin: viewerOrigin
    }
  )
  await page.waitForTimeout(300)
  await hello(page)
  const state = success(await command(page, { type: 'get-state' }))
  expect(state.layers.find(layer => layer.name === 'Walls')?.visible).toBe(true)
  expect(
    await page.evaluate(() =>
      window.bridgeMessages.some(
        message => message.type === 'result' && message.requestId === 'sibling'
      )
    )
  ).toBe(false)
})

test('reports changes made in native overlay controls to the host', async ({
  page
}) => {
  await page.goto(`${hostOrigin}/?viewer=measure.html&toolbar=native`)
  const viewer = page.frameLocator('#viewer')
  await expect(viewer.locator('#mlcad-canvas-host canvas')).toBeVisible()
  await hello(page)
  await expect
    .poll(
      async () =>
        success(await command(page, { type: 'get-state' })).readiness.osnap
    )
    .toBe(true)
  await page.evaluate(() => {
    window.bridgeMessages.length = 0
  })
  await viewer.locator('#mlcad-settings-btn').click()
  await viewer.locator('[data-toolbar-item-id="theme"]').click()
  await expect
    .poll(() =>
      page.evaluate(() =>
        window.bridgeMessages.some(
          message =>
            message.type === 'state-changed' &&
            message.state.settings.theme === 'light'
        )
      )
    )
    .toBe(true)
})

test('reports canvas zoom changes to the host', async ({ page }) => {
  await openHost(page)
  const initial = success(await command(page, { type: 'get-state' })).camera
    .zoom
  await page.evaluate(() => {
    window.bridgeMessages.length = 0
  })
  await page
    .frameLocator('#viewer')
    .locator('#mlcad-canvas-host canvas')
    .hover()
  await page.mouse.wheel(0, -120)
  await expect
    .poll(() =>
      page.evaluate(
        initialZoom =>
          window.bridgeMessages.some(
            message =>
              message.type === 'state-changed' &&
              message.state.camera.zoom !== initialZoom
          ),
        initial
      )
    )
    .toBe(true)
})

test('honors view-only capability and keeps standalone exports unchanged', async ({
  page
}) => {
  await openHost(page, 'view.html')
  expect(
    await command(page, { type: 'measure-mode', mode: 'distance' })
  ).toMatchObject({
    ok: false,
    error: { code: 'unsupported' }
  })
  expect(
    await command(page, { type: 'set-layout', id: 'model' })
  ).toMatchObject({
    ok: false,
    error: { code: 'unsupported' }
  })

  await page.goto(`${viewerOrigin}/standalone.html?toolbar=host`)
  await expect(page.locator('#mlcad-toolbar .ml-ex-ui-toolbar')).toBeVisible()
  await expect(page.locator('.ml-ui-shortcut-toolbar-shell')).toBeVisible()
  await page.goto(`${viewerOrigin}/measure.html?toolbar=host`)
  await expect(page.locator('#mlcad-toolbar .ml-ex-ui-toolbar')).toBeVisible()
})

test('supports embedded packages and waits for multi-file layout loading', async ({
  page
}) => {
  await openHost(page, 'embedded.html')
  expect(
    success(await command(page, { type: 'get-state' })).activeLayoutId
  ).toBe('model')

  await openHost(page, 'multi/viewer.html')
  const request = page.waitForRequest(
    candidate => new URL(candidate.url()).pathname === paperChunkPath
  )
  const result = command(
    page,
    { type: 'set-layout', id: 'paper' },
    'slow-layout'
  )
  await request
  await page.waitForTimeout(150)
  expect(
    await page.evaluate(() =>
      window.bridgeMessages.some(
        message =>
          message.type === 'result' && message.requestId === 'slow-layout'
      )
    )
  ).toBe(false)
  expect(success(await result).activeLayoutId).toBe('paper')
})

test('restores the previous layout after a failed package load', async ({
  page
}) => {
  await openHost(page, 'multi/viewer.html')
  failPaperChunk = true
  try {
    expect(
      await command(page, { type: 'set-layout', id: 'paper' })
    ).toMatchObject({
      ok: false,
      error: { code: 'operation-failed' }
    })
  } finally {
    failPaperChunk = false
  }
  let state = success(await command(page, { type: 'get-state' }))
  expect(state.activeLayoutId).toBe('model')
  expect(state.readiness.geometry).toBe(true)
  state = success(await command(page, { type: 'set-layout', id: 'paper' }))
  expect(state.activeLayoutId).toBe('paper')
})

test('reports failed geometry when layout rollback also fails', async ({
  page
}) => {
  await openHost(page, 'multi/viewer.html')
  expect(
    success(await command(page, { type: 'set-layout', id: 'paper' }))
      .activeLayoutId
  ).toBe('paper')
  failModelChunk = true
  failPaperChunk = true
  try {
    const failedRecovery = page.waitForResponse(
      response =>
        new URL(response.url()).pathname === paperChunkPath &&
        response.status() === 503,
      { timeout: 5000 }
    )
    expect(
      await command(page, { type: 'set-layout', id: 'model' })
    ).toMatchObject({ ok: false, error: { code: 'operation-failed' } })
    await failedRecovery
    expect(
      success(await command(page, { type: 'get-state' })).readiness.geometry
    ).toBe(false)
    await expect
      .poll(() => lifecycle(page))
      .toMatchObject({
        stage: 'failed',
        failure: 'geometry'
      })
  } finally {
    failModelChunk = false
    failPaperChunk = false
  }
})

test('does not report OSNAP readiness when a switched layout fails to load it', async ({
  page
}) => {
  await openHost(page, 'layout-osnap-failure/viewer.html')
  expect(
    await command(page, { type: 'set-layout', id: 'paper' })
  ).toMatchObject({ ok: false, error: { code: 'operation-failed' } })
  const state = success(await command(page, { type: 'get-state' }))
  expect(state.activeLayoutId).toBe('paper')
  expect(state.readiness).toEqual({ geometry: true, osnap: false })
})

test('does not switch layouts while initial OSNAP indexing is running', async ({
  page
}) => {
  const osnapRequest = page.waitForRequest(
    candidate => new URL(candidate.url()).pathname === delayedOsnapPath
  )
  await page.goto(`${hostOrigin}/?viewer=slow/viewer.html`)
  await osnapRequest
  await hello(page)
  const state = success(await command(page, { type: 'get-state' }))
  expect(state.readiness).toEqual({ geometry: true, osnap: false })
  expect(
    await command(page, { type: 'set-layout', id: 'paper' })
  ).toMatchObject({
    ok: false,
    error: { code: 'not-ready' }
  })
  await expect
    .poll(
      async () =>
        success(await command(page, { type: 'get-state' })).readiness.osnap
    )
    .toBe(true)
  expect(
    success(await command(page, { type: 'set-layout', id: 'paper' }))
      .activeLayoutId
  ).toBe('paper')
})

test('exposes only the lifecycle gate before a protected viewer is unlocked', async ({
  page
}) => {
  await page.goto(`${hostOrigin}/?viewer=protected.html`)
  const viewer = page.frameLocator('#viewer')
  await expect(viewer.locator('#mlcad-access-password')).toBeVisible()
  await hello(page)
  await expect
    .poll(() => lifecycle(page))
    .toMatchObject({
      stage: 'access-gate',
      gate: 'password'
    })
  expect(
    await page.evaluate(() =>
      window.bridgeMessages.some(
        message => message.type === 'ready' || message.type === 'result'
      )
    )
  ).toBe(false)
  await viewer.locator('#mlcad-access-password').fill('incorrect')
  await viewer
    .locator('#mlcad-access-form')
    .locator('button[type="submit"]')
    .click()
  await expect(viewer.locator('#mlcad-access-error')).toBeVisible()
  expect(await lifecycle(page)).toMatchObject({
    stage: 'access-gate',
    gate: 'password'
  })
  await viewer.locator('#mlcad-access-password').fill('bridge-test-password')
  await viewer
    .locator('#mlcad-access-form')
    .locator('button[type="submit"]')
    .click()
  await expect(viewer.locator('#mlcad-canvas-host canvas')).toBeVisible()
  await hello(page)
  await expect
    .poll(
      async () =>
        success(await command(page, { type: 'get-state' })).readiness.geometry
    )
    .toBe(true)
  await expect
    .poll(() => lifecycle(page))
    .toMatchObject({
      stage: 'initial-scene-ready',
      gate: null,
      failure: null
    })
})

test('reports initial scene readiness only after progressive geometry is rendered', async ({
  page
}) => {
  const request = page.waitForRequest(
    candidate => new URL(candidate.url()).pathname === delayedInitialChunkPath
  )
  try {
    await page.goto(`${hostOrigin}/?viewer=progress/viewer.html`)
    await request
    await expect.poll(() => releaseDelayedChunk !== null).toBe(true)
    await hello(page)
    await expect
      .poll(() => lifecycle(page), { timeout: 5000 })
      .toMatchObject({
        stage: 'command-ready',
        gate: null,
        failure: null
      })
    expect(
      success(await command(page, { type: 'get-state' })).readiness.geometry
    ).toBe(false)
    expect(
      await page.evaluate(() =>
        window.bridgeMessages.some(
          message =>
            message.type === 'lifecycle' &&
            message.state.stage === 'initial-scene-ready'
        )
      )
    ).toBe(false)

    releaseDelayedChunk?.()
    await expect
      .poll(() => lifecycle(page))
      .toMatchObject({
        stage: 'initial-scene-ready'
      })
    const screenshot = await page
      .frameLocator('#viewer')
      .locator('#mlcad-canvas-host canvas')
      .screenshot()
    const litPixels = await page.evaluate(
      async dataUrl => {
        const image = new Image()
        image.src = dataUrl
        await image.decode()
        const canvas = document.createElement('canvas')
        canvas.width = image.width
        canvas.height = image.height
        const context = canvas.getContext('2d')
        if (!context) throw new Error('Cannot inspect the rendered canvas')
        context.drawImage(image, 0, 0)
        const pixels = context.getImageData(
          0,
          0,
          image.width,
          image.height
        ).data
        let count = 0
        for (let index = 0; index < pixels.length; index += 4) {
          if (pixels[index]! + pixels[index + 1]! + pixels[index + 2]! > 100) {
            count++
          }
        }
        return count
      },
      `data:image/png;base64,${screenshot.toString('base64')}`
    )
    expect(litPixels).toBeGreaterThan(20)

    await page.evaluate(() => {
      window.bridgeMessages.length = 0
    })
    await hello(page)
    await expect
      .poll(() => lifecycle(page))
      .toMatchObject({
        stage: 'initial-scene-ready'
      })
  } finally {
    releaseDelayedChunk?.()
  }
})

test('reports an empty drawing as ready after rendering its empty scene', async ({
  page
}) => {
  for (const viewer of ['empty.html', 'empty-package/viewer.html']) {
    await page.goto(`${hostOrigin}/?viewer=${viewer}`)
    await hello(page)
    await expect
      .poll(() => lifecycle(page))
      .toMatchObject({
        stage: 'initial-scene-ready',
        gate: null,
        failure: null
      })
    await expect(
      page.frameLocator('#viewer').locator('#mlcad-canvas-host canvas')
    ).toBeVisible()
  }
})

test('waits for model geometry required by the initial paper viewport', async ({
  page
}) => {
  const request = page.waitForRequest(
    candidate => new URL(candidate.url()).pathname === delayedViewportModelPath
  )
  try {
    await page.goto(`${hostOrigin}/?viewer=viewport/viewer.html`)
    await request
    await expect.poll(() => releaseViewportModel !== null).toBe(true)
    await hello(page)
    await expect
      .poll(() => lifecycle(page))
      .toMatchObject({
        stage: 'command-ready'
      })
    const state = success(await command(page, { type: 'get-state' }))
    expect(state.activeLayoutId).toBe('paper')
    expect(state.readiness.geometry).toBe(false)
    releaseViewportModel?.()
    await expect
      .poll(() => lifecycle(page))
      .toMatchObject({
        stage: 'initial-scene-ready'
      })
  } finally {
    releaseViewportModel?.()
  }
})

test('reports startup and partial geometry failures without a success signal', async ({
  page
}) => {
  await page.goto(`${hostOrigin}/?viewer=no-layout.html`)
  await hello(page)
  await expect
    .poll(() => lifecycle(page))
    .toMatchObject({
      stage: 'failed',
      failure: 'startup'
    })
  await page.evaluate(() => {
    window.bridgeMessages.length = 0
  })
  await hello(page)
  await expect
    .poll(() => lifecycle(page))
    .toMatchObject({
      stage: 'failed',
      failure: 'startup'
    })

  const request = page.waitForRequest(
    candidate => new URL(candidate.url()).pathname === failedInitialChunkPath
  )
  try {
    await page.goto(`${hostOrigin}/?viewer=failure/viewer.html`)
    await request
    await expect.poll(() => releaseFailedChunk !== null).toBe(true)
    await hello(page)
    await expect
      .poll(() => lifecycle(page))
      .toMatchObject({
        stage: 'command-ready'
      })
    releaseFailedChunk?.()
    await expect
      .poll(() => lifecycle(page))
      .toMatchObject({
        stage: 'failed',
        failure: 'geometry'
      })
    expect(
      await page.evaluate(() =>
        window.bridgeMessages.some(
          message =>
            message.type === 'lifecycle' &&
            message.state.stage === 'initial-scene-ready'
        )
      )
    ).toBe(false)
    await page.evaluate(() => {
      window.bridgeMessages.length = 0
    })
    await hello(page)
    await expect
      .poll(() => lifecycle(page))
      .toMatchObject({
        stage: 'failed',
        failure: 'geometry'
      })
  } finally {
    releaseFailedChunk?.()
  }

  await page.goto(`${hostOrigin}/?viewer=multi/viewer.html`)
  await hello(page)
  await expect
    .poll(() => lifecycle(page))
    .toMatchObject({
      stage: 'initial-scene-ready'
    })
})

test('rejects missing geometry references and mismatched layout payloads', async ({
  page
}) => {
  for (const viewer of [
    'bad-ref/viewer.html',
    'bad-layout/viewer.html',
    'bad-content/viewer.html'
  ]) {
    await page.goto(`${hostOrigin}/?viewer=${viewer}`)
    await hello(page)
    await expect
      .poll(() => lifecycle(page), { timeout: 5000 })
      .toMatchObject({
        stage: 'failed',
        failure: 'geometry'
      })
    expect(
      await page.evaluate(() =>
        window.bridgeMessages.some(
          message =>
            message.type === 'lifecycle' &&
            message.state.stage === 'initial-scene-ready'
        )
      )
    ).toBe(false)
  }
})

test('reports expiry before opening', async ({ page }) => {
  await page.goto(`${hostOrigin}/?viewer=expired.html`)
  await hello(page)
  await expect
    .poll(() => lifecycle(page))
    .toMatchObject({
      stage: 'access-gate',
      gate: 'expired'
    })
  expect(
    await page.evaluate(() =>
      window.bridgeMessages.some(
        message =>
          message.type === 'lifecycle' &&
          message.state.stage === 'initial-scene-ready'
      )
    )
  ).toBe(false)
})

test('reports the package source gate and a successful retry', async ({
  page
}) => {
  await page.goto(`${hostOrigin}/?viewer=missing/viewer.html`)
  const viewer = page.frameLocator('#viewer')
  await expect(viewer.locator('#mlcad-package-url')).toBeVisible()
  await hello(page)
  await expect
    .poll(() => lifecycle(page))
    .toMatchObject({
      stage: 'access-gate',
      gate: 'package-source'
    })
  await viewer
    .locator('#mlcad-package-url')
    .fill(`${viewerOrigin}/missing.json`)
  await viewer.locator('#mlcad-package-url-form button[type="submit"]').click()
  await expect(viewer.locator('#mlcad-package-url')).toBeVisible()
  expect(await lifecycle(page)).toMatchObject({
    stage: 'access-gate',
    gate: 'package-source'
  })
  await viewer
    .locator('#mlcad-package-url')
    .fill(`${viewerOrigin}/multi/drawing.acex.json`)
  await viewer.locator('#mlcad-package-url-form button[type="submit"]').click()
  await expect
    .poll(() => lifecycle(page))
    .toMatchObject({
      stage: 'initial-scene-ready',
      gate: null,
      failure: null
    })
})

test('reports a password lock and allows retry after reload', async ({
  page
}) => {
  await page.goto(`${hostOrigin}/?viewer=protected.html`)
  const viewer = page.frameLocator('#viewer')
  for (let attempt = 0; attempt < 3; attempt++) {
    await viewer.locator('#mlcad-access-password').fill('incorrect')
    await viewer.locator('#mlcad-access-form button[type="submit"]').click()
    if (attempt < 2) {
      await expect(viewer.locator('#mlcad-access-error')).toBeVisible()
    }
  }
  await expect
    .poll(() => lifecycle(page))
    .toMatchObject({
      stage: 'access-gate',
      gate: 'locked'
    })
  await page.reload()
  await hello(page)
  await expect
    .poll(() => lifecycle(page))
    .toMatchObject({
      stage: 'access-gate',
      gate: 'password'
    })
})

test('reports expiry while the password gate is open', async ({ page }) => {
  const protectedSnapshot = await acexHtmlProtectEncodedSnapshot(
    acexHtmlEncodeSnapshot(snapshot()),
    { expiresAt: Date.now() + 10_000, password: 'bridge-test-password' }
  )
  files.set('/password-expiry.html', {
    contentType: 'text/html',
    body: acexHtmlPackHtml(snapshot(), {
      viewerRuntime,
      hostBridge: { parentOrigin: hostOrigin },
      encoded: protectedSnapshot.encoded,
      accessManifest: protectedSnapshot.manifest
    })
  })
  await page.goto(`${hostOrigin}/?viewer=password-expiry.html`)
  await hello(page)
  await expect
    .poll(() => lifecycle(page))
    .toMatchObject({
      stage: 'access-gate',
      gate: 'password'
    })
  await expect
    .poll(() => lifecycle(page), { timeout: 15_000 })
    .toMatchObject({ stage: 'access-gate', gate: 'expired' })
  expect(
    await page.evaluate(() =>
      window.bridgeMessages.some(
        message =>
          message.type === 'lifecycle' &&
          message.state.stage === 'initial-scene-ready'
      )
    )
  ).toBe(false)
})

test('reports an OSNAP failure separately after the initial scene', async ({
  page
}) => {
  const request = page.waitForRequest(
    candidate => new URL(candidate.url()).pathname === failedOsnapPath
  )
  try {
    await page.goto(`${hostOrigin}/?viewer=osnap-failure/viewer.html`)
    await request
    await expect.poll(() => releaseFailedOsnap !== null).toBe(true)
    await hello(page)
    await expect
      .poll(() => lifecycle(page))
      .toMatchObject({
        stage: 'initial-scene-ready'
      })
    expect(
      success(await command(page, { type: 'get-state' })).readiness
    ).toEqual({ geometry: true, osnap: false })
    releaseFailedOsnap?.()
    await expect
      .poll(() => lifecycle(page))
      .toMatchObject({
        stage: 'failed',
        failure: 'osnap'
      })
    await page.evaluate(() => {
      window.bridgeMessages.length = 0
    })
    await hello(page)
    await expect
      .poll(() => lifecycle(page))
      .toMatchObject({
        stage: 'failed',
        failure: 'osnap'
      })
  } finally {
    releaseFailedOsnap?.()
  }
})

test('reports invalid OSNAP chunk references instead of snap readiness', async ({
  page
}) => {
  for (const viewer of [
    'bad-osnap-ref/viewer.html',
    'bad-osnap-layout/viewer.html'
  ]) {
    await page.goto(`${hostOrigin}/?viewer=${viewer}`)
    await hello(page)
    await expect
      .poll(() => lifecycle(page), { timeout: 5000 })
      .toMatchObject({
        stage: 'failed',
        failure: 'osnap'
      })
  }
})

test('initial scene readiness does not wait for OSNAP or texture decoding', async ({
  page
}) => {
  const osnapRequest = page.waitForRequest(
    candidate => new URL(candidate.url()).pathname === delayedOsnapPath
  )
  await page.goto(`${hostOrigin}/?viewer=slow/viewer.html`)
  await osnapRequest
  await hello(page)
  await expect
    .poll(() => lifecycle(page))
    .toMatchObject({
      stage: 'initial-scene-ready'
    })
  expect(success(await command(page, { type: 'get-state' })).readiness).toEqual(
    {
      geometry: true,
      osnap: false
    }
  )

  await page.addInitScript(() => {
    const descriptor = Object.getOwnPropertyDescriptor(
      HTMLImageElement.prototype,
      'src'
    )
    if (!descriptor?.set) throw new Error('Missing image src setter')
    const setSrc = descriptor.set
    Object.defineProperty(HTMLImageElement.prototype, 'src', {
      ...descriptor,
      set(value: string) {
        if (!value.startsWith('blob:')) {
          setSrc.call(this, value)
          return
        }
        window.pendingTestTexture = true
        window.releaseTestTexture = () => {
          setSrc.call(this, value)
          window.pendingTestTexture = false
        }
      }
    })
  })
  await page.goto(`${hostOrigin}/?viewer=textured.html`)
  const viewer = page.frameLocator('#viewer')
  await expect
    .poll(() =>
      viewer.locator('body').evaluate(() => window.pendingTestTexture)
    )
    .toBe(true)
  await hello(page)
  await expect
    .poll(() => lifecycle(page))
    .toMatchObject({
      stage: 'initial-scene-ready'
    })
  expect(
    await viewer.locator('body').evaluate(() => window.pendingTestTexture)
  ).toBe(true)
  await viewer.locator('body').evaluate(() => window.releaseTestTexture?.())
})

test('blocks commands after an open viewer expires', async ({ page }) => {
  const expiresAt = Date.now() + 8000
  files.set('/expiring.html', {
    contentType: 'text/html',
    body: acexHtmlPackHtml(snapshot(), {
      viewerRuntime,
      hostBridge: { parentOrigin: hostOrigin },
      accessManifest: acexHtmlBuildAccessManifest({ expiresAt })
    })
  })
  await openHost(page, 'expiring.html')
  expect(await command(page, { type: 'markup-export' })).toMatchObject({
    ok: true,
    outcome: 'awaiting-user'
  })
  const dialog = page.frameLocator('#viewer').locator('dialog[open]')
  await expect(dialog).toBeVisible()
  await page.waitForTimeout(Math.max(0, expiresAt - Date.now() + 100))
  await expect(dialog).toHaveCount(0)
  await expect
    .poll(() => lifecycle(page))
    .toMatchObject({
      stage: 'access-gate',
      gate: 'expired'
    })
  expect(await command(page, { type: 'get-state' })).toMatchObject({
    ok: false,
    error: { code: 'access-blocked' }
  })
})

test('host controls orbit and each toolbar without resetting the view', async ({
  page
}) => {
  await openHost(page, 'orbit.html')
  const viewer = page.frameLocator('#viewer')
  const cube = viewer.locator('.ml-viewcube-compass')
  const main = viewer.locator('#mlcad-toolbar')
  const shortcut = viewer.locator('.ml-ui-shortcut-toolbar-shell')
  let state = success(await command(page, { type: 'get-state' }))
  expect(state.orbit).toEqual({ available: true, active: false })
  expect(state.chrome).toEqual({
    mainToolbar: false,
    shortcutToolbar: false,
    viewCube: { requested: true, effective: true }
  })

  state = success(await command(page, { type: 'set-orbit', enabled: true }))
  expect(state.orbit.active).toBe(true)
  const orbitCamera = state.camera
  state = success(await command(page, { type: 'set-orbit', enabled: true }))
  expect(state.camera).toEqual(orbitCamera)
  state = success(
    await command(page, {
      type: 'set-chrome',
      target: 'viewcube',
      visible: false
    })
  )
  expect(state.orbit.active).toBe(true)
  expect(state.camera).toEqual(orbitCamera)
  expect(state.chrome.viewCube).toEqual({ requested: false, effective: false })
  await expect(cube).toBeHidden()

  const canvas = viewer.locator('#mlcad-canvas-host canvas')
  const beforeOrbit = await canvas.screenshot()
  const bounds = await canvas.boundingBox()
  if (!bounds) throw new Error('Canvas bounds unavailable')
  const x = bounds.x + bounds.width / 2
  const y = bounds.y + bounds.height / 2
  await page.mouse.move(x, y)
  await page.mouse.down({ button: 'right' })
  await page.mouse.move(x + 80, y - 40, { steps: 8 })
  await page.mouse.up({ button: 'right' })
  expect((await canvas.screenshot()).equals(beforeOrbit)).toBe(false)

  state = success(
    await command(page, {
      type: 'set-chrome',
      target: 'shortcut-toolbar',
      visible: true
    })
  )
  expect(state.chrome.mainToolbar).toBe(false)
  await expect(main).toBeHidden()
  await expect(shortcut).toBeVisible()
  state = success(
    await command(page, {
      type: 'set-chrome',
      target: 'main-toolbar',
      visible: true
    })
  )
  expect(state.chrome.shortcutToolbar).toBe(true)
  await expect(main).toBeVisible()
  await expect(shortcut).toBeVisible()
  await command(page, {
    type: 'set-chrome',
    target: 'shortcut-toolbar',
    visible: false
  })
  await expect(shortcut).toHaveCount(0)
  await expect(main).toBeVisible()

  await page.evaluate(() => {
    window.bridgeMessages.length = 0
  })
  await viewer.locator('[data-toolbar-item-id="settings"]').click()
  const cubeToggle = viewer.locator('[data-toolbar-item-id="viewcube-compass"]')
  await expect(cubeToggle).toHaveAttribute('aria-pressed', 'false')
  await cubeToggle.focus()
  await page.keyboard.press('Enter')
  await expect(cube).toBeVisible()
  await expect
    .poll(() =>
      page.evaluate(() =>
        window.bridgeMessages.some(
          message =>
            message.type === 'state-changed' &&
            message.state.chrome.viewCube.requested
        )
      )
    )
    .toBe(true)

  state = success(await command(page, { type: 'set-layout', id: 'paper' }))
  expect(state.orbit).toEqual({ available: false, active: false })
  expect(state.chrome.viewCube).toEqual({ requested: true, effective: false })
  expect(
    await command(page, { type: 'set-orbit', enabled: true })
  ).toMatchObject({ ok: false, error: { code: 'unsupported' } })
  state = success(await command(page, { type: 'set-layout', id: 'model' }))
  expect(state.chrome.viewCube).toEqual({ requested: true, effective: true })
})

test('rejects 3D controls for 2D-only exports', async ({ page }) => {
  await openHost(page, 'measure.html')
  const state = success(await command(page, { type: 'get-state' }))
  expect(state.orbit).toEqual({ available: false, active: false })
  expect(
    await command(page, { type: 'set-orbit', enabled: true })
  ).toMatchObject({ ok: false, error: { code: 'unsupported' } })
  expect(
    await command(page, {
      type: 'set-chrome',
      target: 'viewcube',
      visible: true
    })
  ).toMatchObject({ ok: false, error: { code: 'unsupported' } })
})

test('applies reciprocal zoom steps in 2D and 3D', async ({ page }) => {
  await openHost(page, 'orbit.html')
  let state = success(await command(page, { type: 'get-state' }))
  const initial2D = state.camera.zoom
  state = success(await command(page, { type: 'zoom', mode: 'in', step: 1.25 }))
  expect(state.camera.zoom).toBeCloseTo(initial2D * 1.25)
  state = success(
    await command(page, { type: 'zoom', mode: 'out', step: 1.25 })
  )
  expect(state.camera.zoom).toBeCloseTo(initial2D)
  state = success(await command(page, { type: 'zoom', mode: 'in' }))
  expect(state.camera.zoom).toBeCloseTo(initial2D * 1.2)

  state = success(await command(page, { type: 'set-orbit', enabled: true }))
  const initial3D = state.camera.zoom
  state = success(await command(page, { type: 'zoom', mode: 'in', step: 1.25 }))
  expect(state.camera.zoom).toBeCloseTo(initial3D * 1.25)
  state = success(
    await command(page, { type: 'zoom', mode: 'out', step: 1.25 })
  )
  expect(state.camera.zoom).toBeCloseTo(initial3D)
})

async function checkRgbBackgrounds(page: Page) {
  await openHost(page, 'space.html')
  const canvas = page
    .frameLocator('#viewer')
    .locator('#mlcad-canvas-host canvas')
  const pixels = async () => {
    const image = (await canvas.screenshot({ scale: 'css' })).toString('base64')
    return page.evaluate(async source => {
      const picture = new Image()
      picture.src = `data:image/png;base64,${source}`
      await picture.decode()
      const probe = document.createElement('canvas')
      probe.width = picture.width
      probe.height = picture.height
      const context = probe.getContext('2d')
      if (!context) throw new Error('Canvas context unavailable')
      context.drawImage(picture, 0, 0)
      const data = context.getImageData(0, 0, probe.width, probe.height).data
      let black = 0
      let white = 0
      const corner = [data[0]!, data[1]!, data[2]!]
      // Resampling thin lines can blend their colors with the background.
      for (let i = 0; i < data.length; i += 4) {
        if (
          data[i]! < corner[0]! - 40 &&
          data[i + 1]! < corner[1]! - 40 &&
          data[i + 2]! < corner[2]! - 40
        )
          black++
        if (
          data[i]! > corner[0]! + 40 &&
          data[i + 1]! > corner[1]! + 40 &&
          data[i + 2]! > corner[2]! + 40
        )
          white++
      }
      return { black, white, corner }
    }, image)
  }
  const expectInk = async (background: number[], ink: 'black' | 'white') => {
    await expect
      .poll(async () => {
        const result = await pixels()
        return result.corner.every((value, i) => value === background[i])
          ? result[ink]
          : 0
      })
      .toBeGreaterThan(10)
  }
  await expect
    .poll(() => lifecycle(page))
    .toMatchObject({ stage: 'initial-scene-ready', failure: null })
  let state = success(
    await command(page, { type: 'set-background', color: '#000000' })
  )
  expect(state.settings.backgroundColor).toBe('#000000')
  await expectInk([0, 0, 0], 'white')
  success(await command(page, { type: 'set-layer', name: '0', visible: false }))
  await expect.poll(async () => (await pixels()).white).toBe(0)
  success(await command(page, { type: 'set-layer', name: '0', visible: true }))
  await expectInk([0, 0, 0], 'white')

  state = success(
    await command(page, { type: 'set-background', color: '#FFFFFF' })
  )
  expect(state.settings.backgroundColor).toBe('#FFFFFF')
  await expectInk([255, 255, 255], 'black')

  state = success(
    await command(page, { type: 'set-background', color: '#808080' })
  )
  expect(state.settings.backgroundColor).toBe('#808080')
  await expectInk([128, 128, 128], 'black')

  state = success(await command(page, { type: 'set-layout', id: 'paper' }))
  expect(state.settings.backgroundColor).toBe('#808080')
  await expectInk([128, 128, 128], 'black')
  state = success(await command(page, { type: 'set-background', color: null }))
  expect(state.settings.backgroundOverride).toBeNull()
  expect(state.settings.backgroundColor).toBe('#FFFFFF')
  state = success(await command(page, { type: 'toggle-background' }))
  expect(state.settings.backgroundColor).toBe('#000000')
  state = success(
    await command(page, { type: 'set-background', color: '#193F7A' })
  )
  expect(state.settings.backgroundColor).toBe('#193F7A')
  expect(state.settings.backgroundOverride).toBe('#193F7A')
  await expectInk([25, 63, 122], 'white')
  state = success(await command(page, { type: 'toggle-background' }))
  expect(state.settings.backgroundOverride).toBe('#E6C085')
  expect(state.settings.backgroundColor).toBe('#E6C085')
  await expectInk([230, 192, 133], 'black')
  state = success(await command(page, { type: 'toggle-background' }))
  expect(state.settings.backgroundOverride).toBe('#193F7A')
  expect(state.settings.backgroundColor).toBe('#193F7A')
  await expectInk([25, 63, 122], 'white')

  await openHost(page, 'multi/viewer.html')
  await expect
    .poll(() => lifecycle(page))
    .toMatchObject({ stage: 'initial-scene-ready', failure: null })
  await command(page, { type: 'set-background', color: '#808080' })
  state = success(await command(page, { type: 'set-layout', id: 'paper' }))
  expect(state.settings.backgroundColor).toBe('#808080')
  await expectInk([128, 128, 128], 'black')
}

test('RGB backgrounds preserve contrasting ink across layouts and chunks', async ({
  page
}) => {
  await checkRgbBackgrounds(page)
})

test.describe('high-DPI', () => {
  test.use({ deviceScaleFactor: 2 })
  test('RGB backgrounds preserve contrasting ink across layouts and chunks', async ({
    page
  }) => {
    await checkRgbBackgrounds(page)
  })
})
