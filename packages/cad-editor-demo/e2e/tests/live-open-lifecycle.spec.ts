import path from 'node:path'
import { fileURLToPath } from 'node:url'

import type { AcApDocManager } from '@mlightcad/cad-simple-viewer'
import { expect, test } from '@playwright/test'

const currentDir = path.dirname(fileURLToPath(import.meta.url))
const fixture = path.resolve(currentDir, '../fixtures/minimal-line.dxf')
const emptyFixture = path.resolve(currentDir, '../fixtures/empty.dxf')
const viewerModule = `/@fs${path.resolve(currentDir, '../../../cad-simple-viewer/src/index.ts')}`

type LifecycleEvent = {
  stage: string
  operationId?: number
  partialGeometry?: boolean
  recoveredPartialContent?: boolean
  renderCount?: number
  processing?: boolean
  phase?: string
}

type TestWindow = Window & {
  lifecycleManager: AcApDocManager
  lifecycleEvents: LifecycleEvent[]
  openResult: Promise<boolean>
  queuedOpens: Promise<boolean[]>
}

test.setTimeout(180_000)

for (const progressiveRendering of [false, true]) {
  test(`initial scene renders after a ${progressiveRendering ? 'progressive' : 'non-progressive'} open`, async ({
    page
  }) => {
    await page.route('**/lifecycle-fixture.dxf', route =>
      route.fulfill({ path: fixture, contentType: 'application/dxf' })
    )
    await page.route('**/lifecycle-missing.dxf', route =>
      route.fulfill({ status: 404, body: 'not found' })
    )
    await page.route('**/lifecycle-empty.dxf', route =>
      route.fulfill({ path: emptyFixture, contentType: 'application/dxf' })
    )
    await page.goto('/')
    await page.evaluate(
      async ({ moduleUrl, progressiveRendering }) => {
        const cad: typeof import('@mlightcad/cad-simple-viewer') = await import(
          /* @vite-ignore */ moduleUrl
        )
        const host = document.createElement('div')
        host.style.width = '640px'
        host.style.height = '480px'
        document.body.appendChild(host)
        const manager = cad.AcApDocManager.createInstance({
          container: host,
          simpleUi: false,
          useMainThreadDraw: true
        })
        const state = window as TestWindow
        state.lifecycleManager = manager
        state.lifecycleEvents = []
        manager.events.documentToBeOpened.addEventListener(event =>
          state.lifecycleEvents.push({
            stage: 'started',
            operationId: event.operationId
          })
        )
        manager.events.documentRead.addEventListener(event =>
          state.lifecycleEvents.push({
            stage: 'read',
            operationId: event.operationId
          })
        )
        manager.events.documentActivated.addEventListener(event =>
          state.lifecycleEvents.push({
            stage: 'activated',
            operationId: event.operationId
          })
        )
        manager.events.initialSceneReady.addEventListener(event =>
          state.lifecycleEvents.push({
            stage: 'ready',
            operationId: event.operationId,
            partialGeometry: event.partialGeometry,
            recoveredPartialContent: event.recoveredPartialContent,
            renderCount: manager.curView.sceneRenderCount,
            processing: manager.curView.isProcessingEntities
          })
        )
        manager.events.openFailed.addEventListener(event =>
          state.lifecycleEvents.push({
            stage: 'failed',
            operationId: event.operationId,
            phase: event.phase
          })
        )
        manager.events.documentToBeOpened.addEventListener(() => {
          throw new Error('Synthetic host start listener failure')
        })
        manager.events.documentActivated.addEventListener(() => {
          throw new Error('Synthetic host activation listener failure')
        })
        state.openResult = manager.openUrl(
          new URL('/lifecycle-fixture.dxf', location.href).href,
          { progressiveRendering }
        )
      },
      { moduleUrl: viewerModule, progressiveRendering }
    )

    expect(await page.evaluate(() => (window as TestWindow).openResult)).toBe(
      true
    )
    await expect
      .poll(
        () =>
          page.evaluate(() =>
            (window as TestWindow).lifecycleEvents.map(event => event.stage)
          ),
        { timeout: 90_000 }
      )
      .toEqual(['started', 'read', 'activated', 'ready'])
    const events = await page.evaluate(
      () => (window as TestWindow).lifecycleEvents
    )
    expect(new Set(events.map(event => event.operationId)).size).toBe(1)
    expect(events[3]).toMatchObject({
      partialGeometry: false,
      recoveredPartialContent: false,
      processing: false
    })
    expect(events[3].renderCount).toBeGreaterThan(0)

    const failedResult = await page.evaluate(async () => {
      const state = window as TestWindow
      return state.lifecycleManager.openUrl(
        new URL('/lifecycle-missing.dxf', location.href).href
      )
    })
    expect(failedResult).toBe(false)
    const afterFailure = await page.evaluate(
      () => (window as TestWindow).lifecycleEvents
    )
    const failed = afterFailure.find(event => event.stage === 'failed')
    expect(failed).toMatchObject({ phase: 'read' })
    const failedStages = afterFailure
      .filter(event => event.operationId === failed?.operationId)
      .map(event => event.stage)
    expect(failedStages).toEqual(['started', 'failed'])

    expect(
      await page.evaluate(() =>
        (window as TestWindow).lifecycleManager.openUrl(
          new URL('/lifecycle-empty.dxf', location.href).href
        )
      )
    ).toBe(true)
    await expect
      .poll(
        () =>
          page.evaluate(
            () =>
              (window as TestWindow).lifecycleEvents.filter(
                event => event.stage === 'ready'
              ).length
          ),
        { timeout: 90_000 }
      )
      .toBe(2)

    if (!progressiveRendering) {
      await page.evaluate(() => {
        const state = window as TestWindow
        state.lifecycleEvents = []
        const manager = state.lifecycleManager
        const onRead = () => {
          manager.events.documentRead.removeEventListener(onRead)
          const view = manager.curView as unknown as {
            _convertEpoch: number
            enqueueDeferredGeometry: (
              run: () => Promise<void>,
              epoch: number
            ) => void
          }
          view.enqueueDeferredGeometry(async () => {
            throw new Error('Synthetic deferred geometry failure')
          }, view._convertEpoch)
        }
        manager.events.documentRead.addEventListener(onRead)
        state.openResult = manager.openUrl(
          new URL('/lifecycle-fixture.dxf', location.href).href
        )
      })
      expect(await page.evaluate(() => (window as TestWindow).openResult)).toBe(
        true
      )
      await expect
        .poll(
          () =>
            page.evaluate(
              () =>
                (window as TestWindow).lifecycleEvents.find(
                  event => event.stage === 'ready'
                )?.partialGeometry
            ),
          { timeout: 90_000 }
        )
        .toBe(true)

      let releaseFirst!: () => void
      const firstGate = new Promise<void>(resolve => {
        releaseFirst = resolve
      })
      await page.route('**/lifecycle-queue-first.dxf', async route => {
        await firstGate
        await route.fulfill({ path: fixture, contentType: 'application/dxf' })
      })
      await page.route('**/lifecycle-queue-second.dxf', route =>
        route.fulfill({ path: fixture, contentType: 'application/dxf' })
      )
      const firstRequest = page.waitForRequest('**/lifecycle-queue-first.dxf')
      await page.evaluate(() => {
        const state = window as TestWindow
        state.lifecycleEvents = []
        state.queuedOpens = Promise.all([
          state.lifecycleManager.openUrl(
            new URL('/lifecycle-queue-first.dxf', location.href).href
          ),
          state.lifecycleManager.openUrl(
            new URL('/lifecycle-queue-second.dxf', location.href).href
          )
        ])
      })
      try {
        await firstRequest
        expect(
          await page.evaluate(() =>
            (window as TestWindow).lifecycleEvents.map(event => event.stage)
          )
        ).toEqual(['started'])
      } finally {
        releaseFirst()
      }
      expect(
        await page.evaluate(() => (window as TestWindow).queuedOpens)
      ).toEqual([true, true])
      await expect
        .poll(
          () =>
            page.evaluate(() =>
              (window as TestWindow).lifecycleEvents.map(event => event.stage)
            ),
          { timeout: 90_000 }
        )
        .toEqual([
          'started',
          'read',
          'activated',
          'ready',
          'started',
          'read',
          'activated',
          'ready'
        ])
    }
  })
}
