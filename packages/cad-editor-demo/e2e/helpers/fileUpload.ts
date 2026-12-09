import { expect, type Page } from '@playwright/test'

/** Open options live on their own landing page, not beside the file card. */
export async function showOpenOptions(page: Page) {
  await page.getByTestId('landing-nav-options').click()
}

/** File open / New Drawing controls live on the Home landing page. */
export async function showLandingHome(page: Page) {
  await page.getByTestId('landing-nav-home').click()
}

async function selectOptionRadio(
  page: Page,
  name: string | RegExp
) {
  await showOpenOptions(page)
  const radio = page.getByRole('radio', { name })
  await expect(radio).toBeVisible()
  await radio.click()
  await expect(radio).toBeChecked()
}

export async function selectAccessMode(
  page: Page,
  mode: 'Read' | 'Review' | 'Write'
) {
  await selectOptionRadio(page, new RegExp(`^${mode}\\b`))
}

export async function selectInitialViewMode(
  page: Page,
  mode: 'Auto' | 'Extents' | 'Saved'
) {
  await selectOptionRadio(page, new RegExp(`^${mode}\\b`))
}

export async function selectTextRendering(
  page: Page,
  mode: 'Main thread' | 'Worker'
) {
  await selectOptionRadio(page, mode)
}

/**
 * Uploads a fixture through the example app's open-options UI.
 *
 * Pixel-based e2e checks need {@link AcApOpenViewMode.Extents} so the full
 * drawing is framed; Write access mode alone defaults to Saved (VPORT) view.
 */
export async function uploadFixture(
  page: Page,
  filePath: string,
  options?: {
    accessMode?: 'Read' | 'Review' | 'Write'
    initialView?: 'Auto' | 'Extents' | 'Saved'
    textRendering?: 'Main thread' | 'Worker'
  }
) {
  // Prefer the landing drop-zone input; other hidden file inputs may exist.
  const fileInput = page
    .locator('.file-open-host input[type="file"], input[type="file"]')
    .first()
  await expect(fileInput).toBeAttached({ timeout: 30_000 })
  await selectAccessMode(page, options?.accessMode ?? 'Write')
  await selectInitialViewMode(page, options?.initialView ?? 'Extents')
  if (options?.textRendering) {
    await selectTextRendering(page, options.textRendering)
  }
  // Options hide the Home page with v-show today; return Home so uploads keep
  // working if that becomes v-if and so the open UI matches a real user path.
  await showLandingHome(page)
  await fileInput.setInputFiles(filePath)
}
