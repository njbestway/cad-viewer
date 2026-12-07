/** @jest-environment jsdom */
import { AcEdPromptDoubleOptions } from '../src/editor/input/prompt/AcEdPromptDoubleOptions'
import { AcEdPromptPointOptions } from '../src/editor/input/prompt/AcEdPromptPointOptions'
import { AcEdPromptStringOptions } from '../src/editor/input/prompt/AcEdPromptStringOptions'
import { AcEdInputManager } from '../src/editor/input/ui/AcEdInputManager'

// mtext-input-box 0.3.10 ships import-only exports that the jest CJS resolver
// cannot resolve; the input manager only needs the editor class shape here.
jest.mock(
  '@mlightcad/mtext-input-box',
  () => ({ MTextInputBox: class {} }),
  { virtual: true }
)

function installMatchMedia() {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: (query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: () => {},
      removeListener: () => {},
      addEventListener: () => {},
      removeEventListener: () => {},
      dispatchEvent: () => false
    })
  })
  // jsdom has no ResizeObserver; the command line only needs the shape.
  Object.defineProperty(window, 'ResizeObserver', {
    writable: true,
    value: class {
      observe() {}
      unobserve() {}
      disconnect() {}
    }
  })
}

const bus = () => ({
  addEventListener: () => {},
  removeEventListener: () => {},
  dispatchEvent: () => {}
})

const eventProxy = () =>
  new Proxy({} as Record<string, ReturnType<typeof bus>>, {
    get: () => bus()
  })

function createManager() {
  const container = document.createElement('div')
  document.body.appendChild(container)
  const view = {
    container,
    canvas: document.createElement('canvas'),
    events: eventProxy(),
    curMousePos: { x: 0, y: 0 },
    viewportToCanvas: (p: { x: number; y: number }) => p,
    canvasToViewport: (p: { x: number; y: number }) => p,
    screenToWorld: (p: { x: number; y: number }) => ({ x: p.x, y: p.y, z: 0 })
  }
  return new AcEdInputManager(view as never, eventProxy() as never)
}

const createJig = () => ({
  end: jest.fn(),
  update: jest.fn(),
  render: jest.fn()
})

describe('AcEdInputManager scripted prompt jig lifecycle', () => {
  beforeEach(() => {
    installMatchMedia()
  })

  test('scripted point ends the prompt jig (grip-menu base point path)', async () => {
    const manager = createManager()
    const jig = createJig()
    const options = new AcEdPromptPointOptions('Base point')
    options.jig = jig as never
    manager.enqueueScriptInputs(['10,20'])
    const result = await manager.getPoint(options)
    expect(result.value).toEqual({ x: 10, y: 20, z: 0 })
    expect(jig.end).toHaveBeenCalledTimes(1)
    manager.dispose()
  })

  test('scripted number ends the prompt jig', async () => {
    const manager = createManager()
    const jig = createJig()
    const options = new AcEdPromptDoubleOptions('Scale factor')
    options.jig = jig as never
    manager.enqueueScriptInputs(['2'])
    const result = await manager.getDouble(options)
    expect(result.value).toBe(2)
    expect(jig.end).toHaveBeenCalledTimes(1)
    manager.dispose()
  })

  test('scripted string ends the prompt jig', async () => {
    const manager = createManager()
    const jig = createJig()
    const options = new AcEdPromptStringOptions('Name')
    options.jig = jig as never
    manager.enqueueScriptInputs(['abc'])
    const result = (await manager.getString(options)) as {
      stringResult?: string
    }
    expect(result.stringResult).toBe('abc')
    expect(jig.end).toHaveBeenCalledTimes(1)
    manager.dispose()
  })

  test('backslash pause keeps the jig for the interactive prompt', () => {
    const manager = createManager()
    const jig = createJig()
    const options = new AcEdPromptPointOptions('Center')
    options.jig = jig as never
    manager.enqueueScriptInputs(['\\'])
    const scripted = (
      manager as unknown as {
        tryGetScriptedPoint(o: AcEdPromptPointOptions): unknown
      }
    ).tryGetScriptedPoint(options)
    expect(scripted).toBeUndefined()
    expect(jig.end).not.toHaveBeenCalled()
    manager.dispose()
  })
})
