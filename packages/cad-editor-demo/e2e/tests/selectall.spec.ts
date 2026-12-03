import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { expect, type Page, test } from '@playwright/test'

import { uploadFixture } from '../helpers/fileUpload'

/** `bsearch-symbols.dxf`: several visible entities spread over the canvas. */
const fixture = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '..',
  'fixtures',
  'bsearch-symbols.dxf'
)

type DocManagerWindow = Window & {
  AcApDocManager: {
    instance: {
      curDocument: {
        database: {
          tables: {
            blockTable: {
              modelSpace: {
                newIterator: () => Iterable<{ objectId: string }>
              }
            }
          }
        }
      }
      curView: {
        selectionSet: { count: number; clear: () => void }
        waitUntilIdle: (ms?: number) => Promise<boolean>
      }
      editor: { isActive: boolean }
      sendStringToExecute: (command: string) => void
    }
  }
}

async function loadFixture(page: Page) {
  await page.goto('/')
  await uploadFixture(page, fixture, { initialView: 'Extents' })
  await expect(page.locator('.ml-cad-container')).toBeVisible({
    timeout: 30_000
  })
  await page.waitForFunction(
    () =>
      Boolean(
        (window as Window & { AcApDocManager?: { instance?: unknown } })
          .AcApDocManager?.instance
      ),
    undefined,
    { timeout: 30_000 }
  )
  await page.evaluate(() =>
    (
      window as unknown as DocManagerWindow
    ).AcApDocManager.instance.curView.waitUntilIdle(30_000)
  )
}

function modelSpaceCount(page: Page) {
  return page.evaluate(
    () =>
      Array.from(
        (
          window as unknown as DocManagerWindow
        ).AcApDocManager.instance.curDocument.database.tables.blockTable.modelSpace.newIterator()
      ).length
  )
}

function selectionCount(page: Page) {
  return page.evaluate(
    () =>
      (window as unknown as DocManagerWindow).AcApDocManager.instance.curView
        .selectionSet.count
  )
}

/** Click an empty canvas corner so the view container owns the keyboard. */
async function focusView(page: Page) {
  const canvas = page.locator('.ml-cad-container canvas').first()
  const box = await canvas.boundingBox()
  if (!box) throw new Error('Canvas bounding box is unavailable')
  const viewContainer = page.locator('.ml-cad-container')
  await expect(async () => {
    await page.mouse.click(box.x + box.width * 0.05, box.y + box.height * 0.1)
    await expect(viewContainer).toBeFocused({ timeout: 1000 })
  }).toPass()
}

test('Ctrl+A selects every entity in the layout', async ({ page }) => {
  await loadFixture(page)
  await focusView(page)
  expect(await selectionCount(page)).toBe(0)

  const total = await modelSpaceCount(page)
  expect(total).toBeGreaterThan(1)

  await page.keyboard.press('Control+A')
  await expect.poll(() => selectionCount(page)).toBe(total)
})

test('SELECTALL command replaces the current selection', async ({ page }) => {
  await loadFixture(page)
  const total = await modelSpaceCount(page)
  expect(total).toBeGreaterThan(1)

  await page.evaluate(() => {
    const mgr = (window as unknown as DocManagerWindow).AcApDocManager.instance
    mgr.curView.selectionSet.clear()
    mgr.sendStringToExecute('selectall')
  })
  await page.waitForFunction(
    () =>
      !(window as unknown as DocManagerWindow).AcApDocManager.instance.editor
        .isActive,
    undefined,
    { timeout: 10_000 }
  )
  await expect.poll(() => selectionCount(page)).toBe(total)
})

test('Ctrl+A in the command line keeps native text select-all', async ({
  page
}) => {
  await loadFixture(page)
  const commandInput = page.locator('input.ml-cli-text')
  await commandInput.focus()
  await page.keyboard.press('Control+A')
  await page.waitForTimeout(300)
  expect(await selectionCount(page)).toBe(0)
})