import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { expect, type Page, test } from '@playwright/test'

import { uploadFixture } from '../helpers/fileUpload'

const fixture = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '..',
  'fixtures',
  'minimal-line.dxf'
)

let viewerModuleUrl: string | undefined

test.beforeEach(({ page }) => {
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

async function openDrawing(page: Page, mode: 'Read' | 'Write' = 'Write') {
  await page.goto('/')
  await uploadFixture(page, fixture, { accessMode: mode })
  await expect(page.locator('.ml-cad-container canvas').first()).toBeVisible({
    timeout: 60_000
  })
  await expect.poll(() => viewerModuleUrl).toBeTruthy()
  await expect
    .poll(
      () =>
        page.evaluate(async url => {
          const mod = await import(/* @vite-ignore */ url)
          return [
            ...mod.AcApDocManager.instance.curDocument.database.tables.blockTable.modelSpace.newIterator()
          ].length
        }, viewerModuleUrl!),
      { timeout: 30_000 }
    )
    .toBe(1)
}

test('simple UI, API and ribbon share the ViewCube preference', async ({
  page
}) => {
  await openDrawing(page)
  await page.evaluate(async url => {
    const mod = await import(/* @vite-ignore */ url)
    const host = document.createElement('div')
    host.id = 'host-simple-toolbar'
    host.style.cssText =
      'position:fixed;left:8px;top:230px;width:350px;height:80px;z-index:9999'
    document.body.appendChild(host)
    const toolbar = new mod.AcUiToolbar({
      host,
      placement: 'top',
      items: [mod.acuiCreateSettingsToolbarItem()],
      i18n: new mod.AcUiI18n(),
      onCommand: () => undefined
    })
    mod.acapBindToolbarDocState(toolbar)
  }, viewerModuleUrl!)

  const cube = page.locator('.ml-viewcube-compass')
  const ucs = page.locator('.ml-ucs-icon')
  await expect(cube).toBeVisible()
  await expect(ucs).toBeVisible()
  await page
    .locator('#host-simple-toolbar [data-toolbar-item-id="settings"]')
    .click()
  const toggle = page.locator('[data-toolbar-item-id="viewcube-compass"]')
  await expect(toggle).toHaveAttribute('aria-pressed', 'true')
  await toggle.focus()
  await page.keyboard.press('Enter')
  await expect(cube).toBeHidden()
  await expect(ucs).toBeVisible()
  expect(
    await page.evaluate(() =>
      JSON.parse(localStorage.getItem('mlightcad.settings.cad-viewer') ?? '{}')
    )
  ).toMatchObject({ isShowViewCubeCompass: false })

  await page.evaluate(async url => {
    const mod = await import(/* @vite-ignore */ url)
    mod.AcApSettingManager.instance.isShowViewCubeCompass = true
  }, viewerModuleUrl!)
  await expect(cube).toBeVisible()
  await page
    .locator('#host-simple-toolbar [data-toolbar-item-id="settings"]')
    .click()
  await expect(toggle).toHaveAttribute('aria-pressed', 'true')

  await page.getByRole('tab', { name: 'View', exact: true }).click()
  const ribbonToggle = page.locator(
    '[data-item-id="cmd-toggle-viewcube-compass"]'
  )
  await expect(ribbonToggle).toBeVisible()
  await ribbonToggle.click()
  await expect(cube).toBeHidden()
  await page
    .locator('#host-simple-toolbar [data-toolbar-item-id="settings"]')
    .click()
  await expect(toggle).toHaveAttribute('aria-pressed', 'false')
})

test('host buttons follow live shortcut state with the native bar hidden', async ({
  page
}) => {
  await openDrawing(page)
  await page.evaluate(async url => {
    const mod = await import(/* @vite-ignore */ url)
    mod.AcApSettingManager.instance.set('isShowShortCutToolbar', false, {
      persist: false
    })
    const host = document.createElement('div')
    host.id = 'host-shortcuts'
    host.style.cssText = 'position:fixed;top:8px;left:8px;z-index:9999'
    document.body.appendChild(host)
    for (const action of ['undo', 'redo', 'erase'] as const) {
      const button = document.createElement('button')
      button.textContent = action
      button.dataset.action = action
      button.addEventListener('click', () => mod.acapRunShortCutAction(action))
      host.appendChild(button)
    }
    mod.acapSubscribeShortCutActionState(state => {
      for (const action of ['undo', 'redo', 'erase'] as const) {
        const button = host.querySelector<HTMLButtonElement>(
          `[data-action="${action}"]`
        )
        if (button) button.disabled = !state[action]
      }
    })
  }, viewerModuleUrl!)

  await expect(page.locator('.ml-ui-shortcut-toolbar-shell')).toBeHidden()
  const erase = page.locator('#host-shortcuts [data-action="erase"]')
  const undo = page.locator('#host-shortcuts [data-action="undo"]')
  const redo = page.locator('#host-shortcuts [data-action="redo"]')
  await expect(erase).toBeDisabled()
  await page.evaluate(async url => {
    const mod = await import(/* @vite-ignore */ url)
    const manager = mod.AcApDocManager.instance
    const ids = [
      ...manager.curDocument.database.tables.blockTable.modelSpace.newIterator()
    ].map(entity => entity.objectId)
    manager.curView.selectionSet.add(ids)
  }, viewerModuleUrl!)
  await expect(erase).toBeEnabled()
  await page.evaluate(async url => {
    const mod = await import(/* @vite-ignore */ url)
    mod.AcApDocManager.instance.sendStringToExecute('line')
  }, viewerModuleUrl!)
  await expect
    .poll(() =>
      page.evaluate(async url => {
        const mod = await import(/* @vite-ignore */ url)
        return mod.AcApDocManager.instance.curView.editor.isActive
      }, viewerModuleUrl!)
    )
    .toBe(true)
  await expect(erase).toBeDisabled()
  await page.evaluate(async url => {
    const mod = await import(/* @vite-ignore */ url)
    mod.AcApDocManager.instance.curView.editor.inputManager.cancelActiveInput()
  }, viewerModuleUrl!)
  await expect
    .poll(() =>
      page.evaluate(async url => {
        const mod = await import(/* @vite-ignore */ url)
        return mod.AcApDocManager.instance.curView.editor.isActive
      }, viewerModuleUrl!)
    )
    .toBe(false)
  await expect(erase).toBeEnabled()
  await erase.click()
  const entityCount = () =>
    page.evaluate(async url => {
      const mod = await import(/* @vite-ignore */ url)
      return [
        ...mod.AcApDocManager.instance.curDocument.database.tables.blockTable.modelSpace.newIterator()
      ].length
    }, viewerModuleUrl!)
  await expect.poll(entityCount).toBe(0)
  await expect(undo).toBeEnabled()
  await undo.click()
  await expect.poll(entityCount).toBe(1)
  await expect(redo).toBeEnabled()
  await redo.click()
  await expect.poll(entityCount).toBe(0)
})

test('host erase is unavailable for CAD entities in read mode', async ({
  page
}) => {
  await openDrawing(page, 'Read')
  const state = await page.evaluate(async url => {
    const mod = await import(/* @vite-ignore */ url)
    const manager = mod.AcApDocManager.instance
    const ids = [
      ...manager.curDocument.database.tables.blockTable.modelSpace.newIterator()
    ].map(entity => entity.objectId)
    manager.curView.selectionSet.add(ids)
    return {
      state: mod.acapGetShortCutActionState(),
      ran: mod.acapRunShortCutAction('erase')
    }
  }, viewerModuleUrl!)
  expect(state.state.erase).toBe(false)
  expect(state.ran).toBe(false)
})

test('host erase tracks markup and measurement selections after document switches', async ({
  page
}) => {
  test.setTimeout(150_000)
  await openDrawing(page)
  await page.evaluate(async url => {
    const mod = await import(/* @vite-ignore */ url)
    const button = document.createElement('button')
    button.id = 'host-overlay-erase'
    button.textContent = 'erase overlay'
    button.style.cssText = 'position:fixed;top:8px;left:8px;z-index:9999'
    document.body.appendChild(button)
    button.addEventListener('click', () => mod.acapRunShortCutAction('erase'))
    mod.acapSubscribeShortCutActionState(state => {
      button.disabled = !state.erase
    })
  }, viewerModuleUrl!)
  const erase = page.locator('#host-overlay-erase')
  await expect(erase).toBeDisabled()

  const opened = await page.evaluate(async url => {
    const mod = await import(/* @vite-ignore */ url)
    return mod.AcApDocManager.instance.newDocument()
  }, viewerModuleUrl!)
  expect(opened).toBe(true)

  await page.evaluate(async url => {
    const mod = await import(/* @vite-ignore */ url)
    const view = mod.AcApDocManager.instance.curView
    mod.commitMarkup(view, {
      id: 'host-markup',
      type: 'line',
      style: { color: '#ff0000' },
      comment: '',
      status: 'open',
      author: '',
      createdAt: '2024-01-01T00:00:00.000Z',
      updatedAt: '2024-01-01T00:00:00.000Z',
      geometry: {
        type: 'line',
        start: { x: 0, y: 0 },
        end: { x: 10, y: 10 }
      }
    })
    mod.getMarkupPresenter().select(view, 'host-markup')
  }, viewerModuleUrl!)
  await expect(erase).toBeEnabled()
  await page.evaluate(async url => {
    const mod = await import(/* @vite-ignore */ url)
    mod.AcApDocManager.instance.curView.htmlTransientManager.deselectAll()
  }, viewerModuleUrl!)
  await expect(erase).toBeDisabled()
  await page.evaluate(async url => {
    const mod = await import(/* @vite-ignore */ url)
    const view = mod.AcApDocManager.instance.curView
    mod.getMarkupPresenter().select(view, 'host-markup')
  }, viewerModuleUrl!)
  await erase.click()
  await expect
    .poll(() =>
      page.evaluate(async url => {
        const mod = await import(/* @vite-ignore */ url)
        return mod.getMarkupStore().has('host-markup')
      }, viewerModuleUrl!)
    )
    .toBe(false)
  await expect(erase).toBeDisabled()

  await page.evaluate(async url => {
    const mod = await import(/* @vite-ignore */ url)
    const manager = mod.AcApDocManager.instance
    const view = manager.curView
    const db = manager.curDocument.database
    mod.placePointMeasurement(
      view,
      db,
      { x: 2, y: 2, z: 0 },
      mod.acapGetCurrentMeasurementStyle(db),
      { id: 'host-measurement' }
    )
    view.htmlTransientManager.selectGroup('host-measurement')
  }, viewerModuleUrl!)
  await expect(erase).toBeEnabled()
  await page.evaluate(async url => {
    const mod = await import(/* @vite-ignore */ url)
    mod.AcApDocManager.instance.curView.htmlTransientManager.deselectAll()
  }, viewerModuleUrl!)
  await expect(erase).toBeDisabled()
  await page.evaluate(async url => {
    const mod = await import(/* @vite-ignore */ url)
    mod.AcApDocManager.instance.curView.htmlTransientManager.selectGroup(
      'host-measurement'
    )
  }, viewerModuleUrl!)
  await erase.click()
  await expect
    .poll(() =>
      page.evaluate(async url => {
        const mod = await import(/* @vite-ignore */ url)
        return mod.AcApDocManager.instance.curView.htmlTransientManager.has(
          'host-measurement'
        )
      }, viewerModuleUrl!)
    )
    .toBe(false)
  await expect(erase).toBeDisabled()

  await page.evaluate(async url => {
    const mod = await import(/* @vite-ignore */ url)
    const manager = mod.AcApDocManager.instance
    await manager.activateDocument(manager.documents[0])
  }, viewerModuleUrl!)
  await expect(erase).toBeDisabled()
})
