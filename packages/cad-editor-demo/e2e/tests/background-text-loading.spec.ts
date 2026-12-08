import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { expect, type Page, type Route, test } from '@playwright/test'

import { uploadFixture } from '../helpers/fileUpload'

const currentDir = path.dirname(fileURLToPath(import.meta.url))
const fixturePath = path.resolve(
  currentDir,
  '..',
  'fixtures',
  'background-text.dxf'
)

// Font files only: `fonts.json` (the catalog) must still load normally.
const FONT_FILE =
  /\/fonts\/(?!fonts\.json)[^?]+\.(?:woff2?|ttf|otf|shx)(?:\?|$)/i

test('open overlay hides before slow fonts arrive, then text loading clears', async ({
  page
}) => {
  const heldFonts: Route[] = []
  await page.route(FONT_FILE, route => {
    heldFonts.push(route)
  })

  await page.goto('/')
  await uploadFixture(page, fixturePath)

  const canvas = page.locator('.ml-cad-container canvas').first()
  await expect(canvas).toBeVisible()

  // Linework is in, the TEXT is waiting on its style font: the overlay is
  // gone and the status bar reports text still loading.
  const textLoading = page.locator('.ml-progress-text')
  await expect(textLoading).toBeVisible({ timeout: 20_000 })
  await expect(textLoading).toHaveText(/Loading text/)
  // Two overlay hosts exist (open progress + busy indicator); none may show.
  await expect(page.locator('.ml-ccl-overlay:visible')).toHaveCount(0)
  await expect.poll(() => heldFonts.length).toBeGreaterThan(0)

  // The canvas is interactive while fonts are pending.
  const box = await canvas.boundingBox()
  expect(box).not.toBeNull()
  await page.mouse.move(box!.x + box!.width / 2, box!.y + box!.height / 2)
  await page.mouse.wheel(0, -240)

  // Release fonts (fail them so the test needs no network); text falls back
  // and the indicator clears.
  await page.unroute(FONT_FILE)
  await Promise.all(heldFonts.map(route => route.abort().catch(() => {})))
  await expect(textLoading).toBeHidden({ timeout: 45_000 })
})

const blockFixturePath = path.resolve(
  currentDir,
  '..',
  'fixtures',
  'background-text-block.dxf'
)

/**
 * Bright pixels in the middle of a canvas screenshot. The edges are skipped:
 * the UCS icon, view cube, toolbar and command line overlap them.
 */
async function countDrawingPixels(page: Page, png: Buffer): Promise<number> {
  return page.evaluate(async imageBase64 => {
    const image = new Image()
    image.src = `data:image/png;base64,${imageBase64}`
    await image.decode()
    const probe = document.createElement('canvas')
    probe.width = image.naturalWidth
    probe.height = image.naturalHeight
    const ctx = probe.getContext('2d')
    if (!ctx) return 0
    ctx.drawImage(image, 0, 0)
    const { data, width, height } = ctx.getImageData(
      0,
      0,
      probe.width,
      probe.height
    )
    let count = 0
    for (let y = Math.floor(height * 0.05); y < height * 0.88; y++) {
      for (let x = Math.floor(width * 0.15); x < width * 0.85; x++) {
        const i = (y * width + x) * 4
        if (data[i] + data[i + 1] + data[i + 2] > 300) count++
      }
    }
    return count
  }, png.toString('base64'))
}

test('draws block linework before the block text fonts arrive', async ({
  page
}) => {
  const heldFonts: Route[] = []
  await page.route(FONT_FILE, route => {
    heldFonts.push(route)
  })

  await page.goto('/')
  // Main-thread text: worker font fetches bypass page.route, so the label
  // could finish (and commit the whole block) despite held fonts.
  await uploadFixture(page, blockFixturePath, {
    textRendering: 'Main thread'
  })

  const canvas = page.locator('.ml-cad-container canvas').first()
  const textLoading = page.locator('.ml-progress-text')
  await expect(textLoading).toBeVisible({ timeout: 20_000 })
  await expect.poll(() => heldFonts.length).toBeGreaterThan(0)

  // The INSERT's square frame spans many rows even though its label still
  // waits for a font. Before, the whole block waited for the font.
  await expect
    .poll(async () => countDrawingPixels(page, await canvas.screenshot()), {
      timeout: 15_000
    })
    .toBeGreaterThan(400)

  await page.unroute(FONT_FILE)
  await Promise.all(heldFonts.map(route => route.abort().catch(() => {})))
  await expect(textLoading).toBeHidden({ timeout: 45_000 })
})
