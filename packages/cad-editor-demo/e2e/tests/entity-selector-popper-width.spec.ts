import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { expect, type Page, test } from '@playwright/test'

import { uploadFixture } from '../helpers/fileUpload'

/** `bsearch-symbols.dxf`: spread symbols, enough for a multi-selection. */
const fixture = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '..',
  'fixtures',
  'bsearch-symbols.dxf'
)

let viewerModuleUrl: string | undefined

test.beforeEach(async ({ page }) => {
  viewerModuleUrl = undefined
  page.on('request', request => {
    if (
      /cad-simple-viewer\/(src\/index\.ts|dist\/cad-simple-viewer\.js)/.test(
        request.url()
      )
    ) {
      viewerModuleUrl = request.url()
    }
  })
})

/** Preselects every model-space entity, like `bsearch.spec.ts` does. */
async function selectAllEntities(page: Page) {
  return page.evaluate(async url => {
    const mod = await import(/* @vite-ignore */ url)
    const manager = mod.AcApDocManager.instance
    const ids: string[] = []
    for (const entity of manager.curDocument.database.tables.blockTable.modelSpace.newIterator()) {
      ids.push(entity.objectId)
    }
    manager.curView.selectionSet.clear()
    manager.curView.selectionSet.add(ids)
    return ids.length
  }, viewerModuleUrl!)
}

test('entity selector dropdown box matches the trigger width', async ({
  page
}) => {
  await page.goto('/')
  await uploadFixture(page, fixture)
  const canvas = page.locator('.ml-cad-container canvas').first()
  await expect(canvas).toBeVisible({ timeout: 60_000 })
  await expect.poll(() => viewerModuleUrl).toBeTruthy()
  expect(await selectAllEntities(page)).toBeGreaterThan(1)

  const commandInput = page.locator('input.ml-cli-text')
  await commandInput.fill('properties')
  await commandInput.press('Enter')

  // The selector only renders for multi-entity selections.
  const selector = page.locator('.ml-entity-selector .el-select')
  await expect(selector).toBeVisible({ timeout: 30_000 })
  await selector.click()
  await expect(page.locator('.el-select__popper:visible')).toBeVisible()

  const widths = await page.evaluate(() => {
    const trigger = document.querySelector('.ml-entity-selector .el-select')
    // Persistent poppers of closed selects stay in the DOM; pick the open one.
    const popper = Array.from(
      document.querySelectorAll<HTMLElement>('.el-select__popper')
    ).find(el => el.getClientRects().length > 0)
    return {
      trigger: trigger?.getBoundingClientRect().width ?? 0,
      popper: popper?.getBoundingClientRect().width ?? 0
    }
  })
  // The palette is wider than the 280px tooltip clamp, so a clamped popper
  // box would show up here as a dropdown narrower than its trigger.
  expect(widths.trigger).toBeGreaterThan(280)
  expect(Math.abs(widths.trigger - widths.popper)).toBeLessThanOrEqual(2)
})