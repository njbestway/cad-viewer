import { expect, test, type Page } from '@playwright/test'
import { fileURLToPath } from 'node:url'
import path from 'node:path'

import { uploadFixture } from '../helpers/fileUpload'

const currentDir = path.dirname(fileURLToPath(import.meta.url))
const invisibleFixturePath = path.resolve(
  currentDir,
  '..',
  'fixtures',
  'invisible-lwpolylines.dxf'
)
const visibleFixturePath = path.resolve(
  currentDir,
  '..',
  'fixtures',
  'visible-lwpolylines.dxf'
)
const invisibleInBlockFixturePath = path.resolve(
  currentDir,
  '..',
  'fixtures',
  'invisible-lwpolylines-in-block.dxf'
)
const visibleInBlockFixturePath = path.resolve(
  currentDir,
  '..',
  'fixtures',
  'visible-lwpolylines-in-block.dxf'
)

test.describe.configure({ mode: 'serial' })

type CadViewerWindow = Window & {
  AcApDocManager?: {
    instance?: {
      curDocument?: unknown
      curView?: {
        backgroundColor?: number
        waitUntilIdle: (ms?: number) => Promise<boolean>
        getDrawingExtents?: () => { isEmpty?: () => boolean } | null | undefined
      }
    }
  }
}

/**
 * Counts non-background canvas pixels (any visible linework/fill).
 */
async function countNonBackgroundPixels(page: Page) {
  const canvas = page.locator('.ml-cad-container canvas').first()
  await expect(canvas).toBeVisible()
  const pngBase64 = (await canvas.screenshot()).toString('base64')

  return page.evaluate(async imageBase64 => {
    const image = new Image()
    image.src = `data:image/png;base64,${imageBase64}`
    await image.decode()

    const probe = document.createElement('canvas')
    probe.width = image.naturalWidth
    probe.height = image.naturalHeight
    const ctx = probe.getContext('2d')
    if (!ctx) {
      throw new Error('Failed to create 2d context for screenshot probe')
    }

    ctx.drawImage(image, 0, 0)
    const { data } = ctx.getImageData(0, 0, probe.width, probe.height)

    let count = 0
    for (let i = 0; i < data.length; i += 8) {
      const r = data[i]
      const g = data[i + 1]
      const b = data[i + 2]
      const a = data[i + 3]
      if (a < 200) continue
      if (r + g + b > 60) count++
    }
    return count
  }, pngBase64)
}

async function loadCadViewer(page: Page, fixturePath: string) {
  await page.goto('/')
  await uploadFixture(page, fixturePath)
  await expect(page.locator('.ml-cad-container')).toBeVisible({
    timeout: 30000
  })
  // The container shows before `@create` assigns `window.AcApDocManager` and
  // before the drawing finishes opening. A fixed sleep reads an empty model
  // space on a slow runner.
  await page.waitForFunction(
    () => {
      const mgr = (window as CadViewerWindow).AcApDocManager?.instance
      return Boolean(mgr?.curDocument && mgr.curView)
    },
    undefined,
    { timeout: 30_000 }
  )
  await page.waitForFunction(
    () => {
      const overlays = Array.from(
        document.querySelectorAll<HTMLElement>('.ml-ccl-overlay')
      )
      return (
        overlays.length === 0 ||
        overlays.every(el => getComputedStyle(el).display === 'none')
      )
    },
    undefined,
    { timeout: 60_000 }
  )
  const idle = await page.evaluate(async () => {
    const mgr = (window as CadViewerWindow).AcApDocManager?.instance
    return mgr?.curView?.waitUntilIdle(60_000) ?? false
  })
  expect(idle).toBe(true)
}

/**
 * Scene extents come from packed batch vertices, not database boxes. Invisible
 * group-60 geometry leaves an empty scene box even when an INSERT remains.
 */
async function hasDrawingExtents(page: Page) {
  return page.evaluate(() => {
    const box = (
      window as CadViewerWindow
    ).AcApDocManager?.instance?.curView?.getDrawingExtents?.()
    if (!box) return false
    return typeof box.isEmpty === 'function' ? !box.isEmpty() : true
  })
}

/** Dark clear color so bright-pixel counts measure linework, not canvas fill. */
async function ensureDarkCanvas(page: Page) {
  await page.evaluate(() => {
    const view = (window as CadViewerWindow).AcApDocManager?.instance?.curView
    if (view) view.backgroundColor = 0
  })
}

/**
 * Regression: DXF group code 60 (entity invisible) must not render in the batched viewer.
 * Mirrors 1_dxf_4.dxf from currentCAD.com where all LWPOLYLINE entities use 60=1.
 */
async function readModelSpaceEntityVisibility(page: Page) {
  return page.evaluate(() => {
    const mgr = (
      window as Window & {
        AcApDocManager?: {
          instance: {
            curDocument: {
              database: {
                tables: {
                  blockTable: {
                    modelSpace: {
                      newIterator: () => Iterable<{
                        type: string
                        visibility: boolean
                      }>
                    }
                  }
                }
              }
            }
          }
        }
      }
    ).AcApDocManager?.instance
    const modelSpace =
      mgr?.curDocument?.database?.tables?.blockTable?.modelSpace
    if (!modelSpace?.newIterator) {
      return [] as Array<{ type: string; visibility: boolean }>
    }
    return [...modelSpace.newIterator()].map(entity => ({
      type: entity.type,
      visibility: entity.visibility
    }))
  })
}

test('honors DXF group code 60 entity visibility for LWPOLYLINE', async ({
  page
}) => {
  await loadCadViewer(page, invisibleFixturePath)
  // Model space can still be empty for a moment after the container is shown.
  await expect
    .poll(
      async () => {
        const entities = await readModelSpaceEntityVisibility(page)
        return (
          entities.length > 0 &&
          entities.every(entity => entity.visibility === false)
        )
      },
      { timeout: 30_000 }
    )
    .toBe(true)
  await expect
    .poll(() => hasDrawingExtents(page), { timeout: 10_000 })
    .toBe(false)
  await ensureDarkCanvas(page)
  const invisiblePixels = await countNonBackgroundPixels(page)

  await page.goto('/')
  await loadCadViewer(page, visibleFixturePath)
  await expect
    .poll(
      async () => {
        const visibleEntities = await readModelSpaceEntityVisibility(page)
        return visibleEntities.some(entity => entity.visibility === true)
      },
      { timeout: 30_000 }
    )
    .toBe(true)
  // Extents fit polls every 300ms and can finish after waitUntilIdle.
  await expect
    .poll(() => hasDrawingExtents(page), { timeout: 30_000 })
    .toBe(true)
  await ensureDarkCanvas(page)
  const visiblePixels = await countNonBackgroundPixels(page)
  expect(visiblePixels).toBeGreaterThan(400)
  expect(visiblePixels - invisiblePixels).toBeGreaterThan(400)
})

async function readBlockDefinitionVisibility(page: Page, blockName: string) {
  return page.evaluate(name => {
    const db = (
      window as Window & {
        AcApDocManager?: {
          instance: {
            curDocument: {
              database: {
                tables: {
                  blockTable: {
                    getAt: (n: string) => {
                      newIterator: () => Iterable<{ visibility: boolean }>
                    } | null
                  }
                }
              }
            }
          }
        }
      }
    ).AcApDocManager?.instance?.curDocument?.database
    const block = db?.tables?.blockTable?.getAt(name)
    if (!block?.newIterator) {
      return [] as boolean[]
    }
    return [...block.newIterator()].map(entity => entity.visibility)
  }, blockName)
}

test('honors DXF group code 60 for entities inside block definitions referenced by INSERT', async ({
  page
}) => {
  await loadCadViewer(page, invisibleInBlockFixturePath)
  // The container shows before the drawing finishes loading on slow runners.
  await expect
    .poll(() => readBlockDefinitionVisibility(page, 'INV_POLY_BLK'), {
      timeout: 30_000
    })
    .toEqual([false])
  // Nested invisible geometry must not contribute batch vertices / scene extents.
  await expect
    .poll(() => hasDrawingExtents(page), { timeout: 10_000 })
    .toBe(false)
  await ensureDarkCanvas(page)
  const invisibleInsertPixels = await countNonBackgroundPixels(page)

  await page.goto('/')
  await loadCadViewer(page, visibleInBlockFixturePath)
  await expect
    .poll(() => readBlockDefinitionVisibility(page, 'VIS_POLY_BLK'), {
      timeout: 30_000
    })
    .toEqual([true])
  await expect
    .poll(() => hasDrawingExtents(page), { timeout: 30_000 })
    .toBe(true)
  await ensureDarkCanvas(page)
  const visibleInsertPixels = await countNonBackgroundPixels(page)
  expect(visibleInsertPixels).toBeGreaterThan(400)
  expect(visibleInsertPixels - invisibleInsertPixels).toBeGreaterThan(400)
})
