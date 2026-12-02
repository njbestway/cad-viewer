import { acedAppendSelectionKeywords } from '../src/editor/input/handler/AcEdSelectionKeywords'
import type { AcEdKeyword } from '../src/editor/input/prompt/AcEdKeyword'
import { AcEdPromptKeywordOptions } from '../src/editor/input/prompt/AcEdPromptKeywordOptions'
import {
  AcEdSelectionSession,
  AcEdSelectionSessionResult
} from '../src/editor/input/session/AcEdSelectionSession'

/**
 * Contract tests for the interactive "Select objects:" session.
 *
 * Built-in selection keywords (ALL/Previous/…) must be consumed internally via
 * the callback and keep the prompt alive (never resolve); command-registered
 * keywords finish and bubble out; empty Enter accepts; Escape cancels; invalid
 * input is rejected without finishing. This is the parity seam that lets `all`
 * be typed at a selection prompt instead of falling through to command dispatch.
 */
describe('AcEdSelectionSession routing', () => {
  const createCliStub = () =>
    ({
      clearInput: jest.fn(),
      setInputReadOnly: jest.fn(),
      renderKeywordPrompt: jest.fn(),
      focusInput: jest.fn(),
      clear: jest.fn()
    }) as any

  const createOptions = (commandKeyword?: string) => {
    const options = new AcEdPromptKeywordOptions('Select objects')
    if (commandKeyword) {
      options.keywords.add(commandKeyword, commandKeyword, commandKeyword)
    }
    const builtin = new Set(acedAppendSelectionKeywords(options.keywords))
    return { options, builtin }
  }

  const createSession = (
    opts: { options: AcEdPromptKeywordOptions; builtin: Set<AcEdKeyword> },
    allowTyping = true
  ) => {
    const cli = createCliStub()
    const builtinCalls: string[] = []
    const resolved: AcEdSelectionSessionResult[] = []
    const session = new AcEdSelectionSession(
      cli,
      opts.options,
      globalName => builtinCalls.push(globalName),
      keyword => opts.builtin.has(keyword),
      allowTyping
    )
    ;(session as any).resolve = (value: AcEdSelectionSessionResult) =>
      resolved.push(value)
    return { session, cli, builtinCalls, resolved }
  }

  test('built-in ALL is consumed internally and keeps the session alive', () => {
    const { session, cli, builtinCalls, resolved } = createSession(
      createOptions()
    )
    const handled = session.handleEnter('all')

    expect(handled).toBe(true)
    expect(builtinCalls).toEqual(['ALL'])
    expect(resolved).toEqual([])
    // Prompt re-rendered + input cleared so the user can continue selecting.
    expect(cli.renderKeywordPrompt).toHaveBeenCalled()
    expect(cli.clearInput).toHaveBeenCalled()
  })

  test('built-in aliases resolve to canonical globals (p/r/u/l)', () => {
    const { session, builtinCalls, resolved } = createSession(createOptions())
    session.handleEnter('p')
    session.handleEnter('r')
    session.handleEnter('u')
    session.handleEnter('l')

    expect(builtinCalls).toEqual(['Previous', 'Remove', 'Undo', 'Last'])
    expect(resolved).toEqual([])
  })

  test('mode keywords (a/w/c/si) stay internal', () => {
    const { session, builtinCalls, resolved } = createSession(createOptions())
    session.handleEnter('a')
    session.handleEnter('w')
    session.handleEnter('c')
    session.handleEnter('si')

    expect(builtinCalls).toEqual(['Add', 'Window', 'Crossing', 'SIngle'])
    expect(resolved).toEqual([])
  })

  test('command-registered keyword finishes and bubbles out', () => {
    const { session, builtinCalls, resolved } = createSession(
      createOptions('Exit')
    )
    const handled = session.handleEnter('exit')

    expect(handled).toBe(true)
    expect(builtinCalls).toEqual([])
    expect(resolved).toEqual([{ type: 'keyword', keyword: 'Exit' }])
  })

  test('command keyword wins an alias collision with a built-in', () => {
    // A command keyword whose alias is "A" must beat the built-in Add(A).
    const options = new AcEdPromptKeywordOptions('Select objects')
    options.keywords.add('Align', 'Align', 'Align')
    const builtin = new Set(acedAppendSelectionKeywords(options.keywords))
    const { session, builtinCalls, resolved } = createSession({
      options,
      builtin
    })

    session.handleEnter('a')

    expect(builtinCalls).toEqual([])
    expect(resolved).toEqual([{ type: 'keyword', keyword: 'Align' }])
  })

  test('command keyword sharing a built-in global name (HATCH Undo) bubbles out', () => {
    // HATCH registers its own `Undo` on the selection prompt. Routing must be by
    // keyword identity, not global name, so `u` finishes as a command keyword
    // instead of being swallowed by the built-in Undo.
    const options = new AcEdPromptKeywordOptions('Select objects')
    options.keywords.add('Undo(U)', 'Undo', 'Undo')
    const builtin = new Set(acedAppendSelectionKeywords(options.keywords))
    const { session, builtinCalls, resolved } = createSession({
      options,
      builtin
    })

    const handled = session.handleEnter('u')

    expect(handled).toBe(true)
    expect(builtinCalls).toEqual([])
    expect(resolved).toEqual([{ type: 'keyword', keyword: 'Undo' }])
  })

  test('empty Enter accepts the current selection (ok)', () => {
    const { session, resolved } = createSession(createOptions())
    const handled = session.handleEnter('   ')

    expect(handled).toBe(true)
    expect(resolved).toEqual([{ type: 'ok' }])
  })

  test('Escape cancels', () => {
    const { session, resolved } = createSession(createOptions())
    session.handleEscape()

    expect(resolved).toEqual([{ type: 'cancel' }])
  })

  test('invalid input is rejected without finishing', () => {
    const { session, builtinCalls, resolved } = createSession(createOptions())
    const handled = session.handleEnter('bogus')

    expect(handled).toBe(false)
    expect(builtinCalls).toEqual([])
    expect(resolved).toEqual([])
  })

  test('allowTyping=false swallows Enter without resolving', () => {
    const { session, builtinCalls, resolved } = createSession(
      createOptions(),
      false
    )
    const handled = session.handleEnter('all')

    expect(handled).toBe(true)
    expect(builtinCalls).toEqual([])
    expect(resolved).toEqual([])
  })

  test('forced global (_all) still routes to the built-in', () => {
    const { session, builtinCalls, resolved } = createSession(createOptions())
    session.handleEnter('_all')

    expect(builtinCalls).toEqual(['ALL'])
    expect(resolved).toEqual([])
  })
})