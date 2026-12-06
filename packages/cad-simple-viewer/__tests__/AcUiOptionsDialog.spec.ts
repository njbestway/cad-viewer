/**
 * @jest-environment jsdom
 */

import {
  AcDbDatabase,
  AcDbSystemVariables,
  AcDbSysVarManager
} from '@mlightcad/data-model'

import { acapDefaultMouseBindings } from '../src/app/AcApMouseBindings'
import { AcApSettingManager } from '../src/app/AcApSettingManager'
import { AcApI18n } from '../src/i18n/AcApI18n'
import enMain from '../src/i18n/en/main'
import { AcUiOptionsDialog } from '../src/ui/AcUiOptionsDialog'

function select(dialog: HTMLElement, mode: string, action: string) {
  return dialog.querySelector<HTMLSelectElement>(
    `[data-mode="${mode}"][data-action="${action}"] select`
  )!
}

function button(dialog: HTMLElement, text: string) {
  return Array.from(dialog.querySelectorAll('button')).find(
    element => element.textContent === text
  )!
}

function toggleByLabel(
  dialog: HTMLElement,
  label: string
): HTMLInputElement | null {
  const labelEl = Array.from(
    dialog.querySelectorAll('.ml-ui-form-toggle-label')
  ).find(element => element.textContent === label)
  return (
    labelEl
      ?.closest('label')
      ?.querySelector<HTMLInputElement>('input[type="checkbox"]') ?? null
  )
}

describe('Options dialog', () => {
  beforeAll(() => {
    AcApI18n.mergeLocaleMessage('en', { main: enMain })
    AcApI18n.setCurrentLocale('en')
  })

  beforeEach(() => {
    localStorage.clear()
    AcApSettingManager.resetInstanceForTesting()
    document.body.replaceChildren()
  })

  it('saves mouse bindings when the dialog is confirmed', async () => {
    const database = new AcDbDatabase()
    const opened = AcUiOptionsDialog.open(document.body, database)
    const dialog = document.querySelector<HTMLElement>('[role="dialog"]')!

    const tab = Array.from(dialog.querySelectorAll('[role="tab"]')).find(
      element => element.textContent === 'Mouse bindings'
    )!
    tab.dispatchEvent(new MouseEvent('click'))
    const pan = select(dialog, '2d', 'pan')
    pan.value = 'right'
    pan.dispatchEvent(new Event('change'))
    button(dialog, 'OK').click()

    await opened
    expect(AcApSettingManager.instance.get('mouseBindings')['2d'].pan).toBe(
      'right'
    )
  })

  it('keeps the dialog open and shows the conflict when bindings collide', async () => {
    const database = new AcDbDatabase()
    const opened = AcUiOptionsDialog.open(document.body, database)
    const dialog = document.querySelector<HTMLElement>('[role="dialog"]')!

    const pan = select(dialog, '2d', 'pan')
    pan.value = 'left'
    pan.dispatchEvent(new Event('change'))
    button(dialog, 'OK').click()

    expect(dialog.querySelector('[role="alert"]')?.textContent).toContain(
      'Select / pick'
    )
    expect(AcApSettingManager.instance.get('mouseBindings')).toEqual(
      acapDefaultMouseBindings()
    )
    expect(dialog.isConnected).toBe(true)

    button(dialog, 'Cancel').click()
    await opened
  })

  it('applies Show rollover ToolTips to isShowEntityInfo and ROLLOVERTIPS', async () => {
    const database = new AcDbDatabase()
    expect(AcApSettingManager.instance.isShowEntityInfo).toBe(false)

    const opened = AcUiOptionsDialog.open(document.body, database)
    const dialog = document.querySelector<HTMLElement>('[role="dialog"]')!
    expect(dialog.querySelector('.ml-ui-form-split')).not.toBeNull()

    const toggle = toggleByLabel(dialog, 'Show rollover ToolTips')
    expect(toggle).toBeTruthy()
    expect(toggle!.checked).toBe(false)
    toggle!.checked = true
    toggle!.dispatchEvent(new Event('change'))
    button(dialog, 'OK').click()
    await opened

    expect(AcApSettingManager.instance.isShowEntityInfo).toBe(true)
    expect(
      AcDbSysVarManager.instance().getVar(
        AcDbSystemVariables.ROLLOVERTIPS,
        database
      )
    ).toBe(1)
  })
})
