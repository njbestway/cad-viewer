/** @jest-environment jsdom */

jest.mock('../src/app', () => ({
  AcApDocManager: {
    instance: {
      sendStringToExecute: jest.fn(),
      lookupLocalCmd: jest.fn((name: string) => ({
        globalName: name,
        localName: name
      })),
      searchCommandsByPrefix: jest.fn(() => []),
      searchLazyCommandsByPrefix: jest.fn(() => []),
      isLazyPluginCommand: jest.fn(() => false),
      commandManager: {
        getCommandAliases: jest.fn(() => [])
      },
      editor: {
        events: {
          commandWillStart: {
            addEventListener: jest.fn(),
            removeEventListener: jest.fn()
          },
          commandEnded: {
            addEventListener: jest.fn(),
            removeEventListener: jest.fn()
          }
        }
      }
    }
  },
  AcApSettingManager: {
    instance: { isShowCommandLine: true }
  }
}))

jest.mock('../src/i18n', () => ({
  AcApI18n: {
    t: (key: string, options?: { fallback?: string }) =>
      options?.fallback ?? key,
    cmdDescription: () => '',
    events: {
      localeChanged: {
        addEventListener: jest.fn(),
        removeEventListener: jest.fn()
      }
    }
  }
}))

import { AcApDocManager } from '../src/app'
import { AcEdPromptKeywordOptions } from '../src/editor/input/prompt/AcEdPromptKeywordOptions'
import { AcEdCommandLine } from '../src/editor/input/ui/AcEdCommandLine'

const searchCommandsByPrefix = AcApDocManager.instance
  .searchCommandsByPrefix as jest.Mock
const searchLazyCommandsByPrefix = AcApDocManager.instance
  .searchLazyCommandsByPrefix as jest.Mock
const commandWillStart = AcApDocManager.instance.editor.events
  .commandWillStart as unknown as { addEventListener: jest.Mock }

function press(target: Element, key: string): KeyboardEvent {
  const event = new KeyboardEvent('keydown', {
    key,
    bubbles: true,
    cancelable: true
  })
  target.dispatchEvent(event)
  return event
}

/**
 * The auto-complete popup must never outlive the input/session that produced
 * it: Enter/Esc on a prompt, session teardown via clear(), and programmatic
 * command starts all have to dismiss it (no outside click happens on those
 * paths, so the document-click guard alone leaves a stale floating list).
 */
describe('AcEdCommandLine auto-complete popup lifecycle', () => {
  let container: HTMLDivElement
  let cli: AcEdCommandLine
  let input: HTMLInputElement
  let willStartHandlers: Array<() => void>

  const popup = () =>
    container.querySelector('.ml-cli-cmd-popup') as HTMLDivElement
  const popupOpen = () => !popup().classList.contains('ml-cli-hidden')

  const openPopup = (text: string) => {
    input.focus()
    input.value = text
    input.dispatchEvent(new Event('input', { bubbles: true }))
    expect(popupOpen()).toBe(true)
  }

  const startRadiusSession = () =>
    cli.getPromptInput<number>(
      new AcEdPromptKeywordOptions('Specify radius'),
      text => (Number.isFinite(Number(text)) ? Number(text) : null),
      { mode: 'geometric', allowNone: false }
    )

  beforeAll(() => {
    ;(globalThis as { ResizeObserver?: unknown }).ResizeObserver = class {
      observe() {}
      unobserve() {}
      disconnect() {}
    }
  })

  beforeEach(() => {
    searchCommandsByPrefix.mockReset()
    searchCommandsByPrefix.mockReturnValue([
      {
        commandGroup: 'ACAD',
        command: { globalName: 'LINE', localName: 'LINE' }
      }
    ])
    searchLazyCommandsByPrefix.mockReset()
    searchLazyCommandsByPrefix.mockReturnValue([])
    willStartHandlers = []
    commandWillStart.addEventListener.mockReset()
    commandWillStart.addEventListener.mockImplementation((fn: () => void) => {
      willStartHandlers.push(fn)
    })
    container = document.createElement('div')
    container.tabIndex = -1
    document.body.appendChild(container)
    cli = new AcEdCommandLine(container)
    input = container.querySelector('.ml-cli-text') as HTMLInputElement
  })

  afterEach(() => {
    cli.dispose()
    container.remove()
  })

  it('closes the popup when Enter confirms a prompt session', async () => {
    const pending = startRadiusSession()
    openPopup('L')

    input.value = '5'
    press(input, 'Enter')

    await expect(pending).resolves.toEqual({ kind: 'value', value: 5 })
    expect(popupOpen()).toBe(false)
  })

  it('closes the popup when Escape cancels a prompt session', async () => {
    const pending = startRadiusSession()
    openPopup('L')

    press(input, 'Escape')

    await expect(pending).resolves.toEqual({ kind: 'none' })
    expect(popupOpen()).toBe(false)
  })

  it('closes the popup when Enter is rejected as invalid prompt input', async () => {
    const pending = startRadiusSession()
    openPopup('abc')

    press(input, 'Enter')

    // The session keeps prompting, but the suggestion list must not linger.
    expect(cli.hasActiveSession).toBe(true)
    expect(popupOpen()).toBe(false)

    cli.cancelActiveSession()
    await expect(pending).resolves.toEqual({ kind: 'none' })
  })

  it('closes the popup when the input manager clears the line', () => {
    openPopup('L')

    // Session teardown (AcEdInputSession.cleanup) goes through clear().
    cli.clear()

    expect(popupOpen()).toBe(false)
  })

  it('closes the popup when a command starts programmatically', () => {
    openPopup('L')
    expect(willStartHandlers.length).toBeGreaterThan(0)

    // Grip menu / shortcut / agent paths start commands without a click,
    // so the document-click guard never runs.
    willStartHandlers.forEach(fn => fn())

    expect(popupOpen()).toBe(false)
  })

  it('still opens the popup for idle typing and closes it on execute', () => {
    openPopup('L')

    press(input, 'Enter')

    expect(popupOpen()).toBe(false)
  })
})