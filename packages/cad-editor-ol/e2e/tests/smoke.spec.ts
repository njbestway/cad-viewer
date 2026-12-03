import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { expect, type Page, test } from '@playwright/test'

import { clickRibbonButton } from '../helpers/ribbon'

const currentDir = path.dirname(fileURLToPath(import.meta.url))
const fixturePath = path.resolve(
  currentDir,
  '..',
  'fixtures',
  'minimal-line.dxf'
)

/**
 * OPEN typed on the command line triggers the built-in native file picker
 * (`acapPickLocalCadFile` clicks a hidden `<input type="file">`), which
 * Playwright intercepts as a `filechooser` event.
 */
async function openFixture(page: Page) {
  const cli = page.locator('.ml-cli-text')
  await expect(cli).toBeVisible()
  const chooserPromise = page.waitForEvent('filechooser')
  await cli.fill('OPEN')
  await cli.press('Enter')
  const chooser = await chooserPromise
  await chooser.setFiles(fixturePath)
}

/**
 * Waits until the drawing has actually reached the framebuffer. The scene
 * stays busy with deferred glyph jobs after convert drains and the animation
 * loop skips WebGL while busy, so polling real pixels is the only reliable
 * readiness signal.
 */
async function waitForDrawingPainted(page: Page, timeoutMs = 60_000) {
  const canvas = page.locator('.ml-cad-container canvas').first()
  const deadline = Date.now() + timeoutMs
  let white = 0
  while (Date.now() < deadline) {
    const pngBase64 = (await canvas.screenshot()).toString('base64')
    white = await page.evaluate(async imageBase64 => {
      const image = new Image()
      image.src = `data:image/png;base64,${imageBase64}`
      await image.decode()
      const probe = document.createElement('canvas')
      probe.width = image.naturalWidth
      probe.height = image.naturalHeight
      const ctx = probe.getContext('2d')
      if (!ctx) throw new Error('Failed to create 2d context for pixel probe')
      ctx.drawImage(image, 0, 0)
      const { data } = ctx.getImageData(0, 0, probe.width, probe.height)
      let count = 0
      // Sample every other pixel for speed; the white line on the dark
      // model-space background still yields a stable signal.
      for (let i = 0; i < data.length; i += 8) {
        if (
          data[i + 3] > 220 &&
          data[i] > 225 &&
          data[i + 1] > 225 &&
          data[i + 2] > 225
        ) {
          count++
        }
      }
      return count
    }, pngBase64)
    if (white > 20) return white
    await page.waitForTimeout(250)
  }
  return white
}

test('editor shell mounts with ribbon, canvas and status bar', async ({
  page
}) => {
  const pageErrors: string[] = []
  page.on('pageerror', error => pageErrors.push(error.message))

  await page.goto('/')
  await expect(page.locator('.ml-cad-viewer-container')).toBeVisible()
  await expect(page.locator('.ml-cad-container canvas').first()).toBeVisible({
    timeout: 30_000
  })
  await expect(page.locator('.ml-status-bar')).toBeVisible()
  await expect(page.locator('.ml-orbit-mode-button')).toBeVisible()
  expect(pageErrors).toEqual([])
})

test('opens a local DXF through the OPEN command', async ({ page }) => {
  const pageErrors: string[] = []
  page.on('pageerror', error => pageErrors.push(error.message))

  await page.goto('/')
  await openFixture(page)
  expect(await waitForDrawingPainted(page)).toBeGreaterThan(20)
  expect(pageErrors).toEqual([])
})

test('view tab toggles the status bar and restores it', async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('.ml-status-bar')).toBeVisible()
  await page.getByRole('tab', { name: '视图' }).click()

  await clickRibbonButton(page, 'cmd-toggle-status-bar')
  await expect(page.locator('.ml-status-bar')).toHaveCount(0)
  // The orbit button lives in the status bar and hides with it.
  await expect(page.locator('.ml-orbit-mode-button')).toHaveCount(0)

  await clickRibbonButton(page, 'cmd-toggle-status-bar')
  await expect(page.locator('.ml-status-bar')).toBeVisible()
  await expect(page.locator('.ml-orbit-mode-button')).toBeVisible()
})

test('view tab toggles the ViewCube compass; orbit button flips aria-pressed', async ({
  page
}) => {
  await page.goto('/')
  const compass = page.locator('.ml-viewcube-compass')
  await expect(compass).toBeVisible()
  await page.getByRole('tab', { name: '视图' }).click()

  await clickRibbonButton(page, 'cmd-toggle-viewcube-compass')
  // The overlay hides via display:none and keeps its DOM node.
  await expect(compass).toBeHidden()
  await clickRibbonButton(page, 'cmd-toggle-viewcube-compass')
  await expect(compass).toBeVisible()

  const orbit = page.locator('.ml-orbit-mode-button')
  await expect(orbit).toHaveAttribute('aria-pressed', 'false')
  await orbit.click()
  await expect(orbit).toHaveAttribute('aria-pressed', 'true')
  await orbit.click()
  await expect(orbit).toHaveAttribute('aria-pressed', 'false')
})

test('status bar button click keeps keyboard shortcuts alive', async ({
  page
}) => {
  await page.goto('/')
  const orbit = page.locator('.ml-orbit-mode-button')
  await expect(orbit).toBeVisible()
  await orbit.click()
  await page.keyboard.press('Escape')
  // The clicked chrome button must not keep focus: the next keypress would
  // paint its :focus-visible ring and the view shortcut guard would swallow
  // every key until the canvas is clicked.
  expect(await orbit.evaluate(el => el.matches(':focus-visible'))).toBe(false)
  // AutoCAD type-anywhere: a printable key must still reach the command line.
  await page.keyboard.press('l')
  await expect(page.locator('.ml-cli-text')).toHaveValue('l')
})

test('closing a status bar menu returns focus to the drawing area', async ({
  page
}) => {
  await page.goto('/')
  await page.locator('.ml-setting-button').click()
  const item = page
    .locator('.el-dropdown-menu:visible .el-dropdown-menu__item')
    .first()
  await expect(item).toBeVisible()
  await item.click()
  // el-tooltip settles focus (to <body>) only after the leave transition,
  // so the guarded focus return runs on a short delay.
  await page.waitForTimeout(450)
  await page.keyboard.press('l')
  await expect(page.locator('.ml-cli-text')).toHaveValue('l')
})
