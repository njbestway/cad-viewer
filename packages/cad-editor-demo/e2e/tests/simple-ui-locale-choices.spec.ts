import path from 'node:path'
import { fileURLToPath } from 'node:url'

import type { AcApDocManager } from '@mlightcad/cad-simple-viewer'
import { expect, test } from '@playwright/test'

import { uploadFixture } from '../helpers/fileUpload'

const currentDir = path.dirname(fileURLToPath(import.meta.url))
const fixture = path.resolve(currentDir, '../fixtures/minimal-line.dxf')
const chromeUrl =
  '/@fs' +
  path.resolve(
    currentDir,
    '../../../cad-simple-viewer/src/ui/AcApSimpleUiChrome.ts'
  )
const i18nUrl =
  '/@fs' +
  path.resolve(currentDir, '../../../cad-simple-viewer/src/i18n/AcApI18n.ts')

test('limits the simple UI language picker without removing other locales', async ({
  page
}) => {
  await page.goto('/')
  await uploadFixture(page, fixture)
  await page.waitForFunction(
    () =>
      Boolean(
        (window as Window & { AcApDocManager?: typeof AcApDocManager })
          .AcApDocManager?.instance?.curDocument
      ),
    undefined,
    { timeout: 60_000 }
  )

  await page.evaluate(async url => {
    const { AcApSimpleUiChrome } = await import(url)
    const manager = (
      window as Window & { AcApDocManager?: typeof AcApDocManager }
    ).AcApDocManager?.instance
    if (!manager) throw new Error('Viewer has not initialized')
    const host = document.createElement('div')
    Object.assign(host.style, {
      position: 'fixed',
      top: '100px',
      right: '100px',
      width: '300px',
      height: '300px',
      zIndex: '10000'
    })
    document.body.appendChild(host)
    const chrome = new AcApSimpleUiChrome({
      host,
      layout: 'desktop',
      localeChoices: ['en', 'ja'],
      toolbar: { items: [{ preset: 'locale' }] }
    })
    chrome.start(manager.commandManager)
  }, chromeUrl)

  await page.locator('[data-toolbar-item-id="locale"]').click()
  await expect(page.locator('[data-toolbar-item-id="locale-en"]')).toBeVisible()
  await expect(page.locator('[data-toolbar-item-id="locale-ja"]')).toBeVisible()
  await expect(page.locator('[data-toolbar-item-id="locale-zh"]')).toHaveCount(
    0
  )
  await page.locator('[data-toolbar-item-id="locale-ja"]').click()
  await expect
    .poll(() =>
      page.evaluate(
        async url => (await import(url)).AcApI18n.currentLocale,
        i18nUrl
      )
    )
    .toBe('ja')

  const chinese = await page.evaluate(async url => {
    const { AcApI18n } = await import(url)
    AcApI18n.setCurrentLocale('zh')
    return AcApI18n.t('simpleUi.toolbar.layerShort')
  }, i18nUrl)
  expect(chinese).toBe('图层')
  await expect(
    page.locator('[data-toolbar-item-id="locale"] .ml-ex-ui-locale-badge')
  ).toHaveText('中')
})
