import {
  ACED_SELECTION_KEYWORDS,
  acedAppendSelectionKeywords,
  acedIsSelectionKeyword
} from '../src/editor/input/handler/AcEdSelectionKeywords'
import { AcEdKeywordCollection } from '../src/editor/input/prompt/AcEdKeywordCollection'

/**
 * Registry tests for the built-in AutoCAD "Select objects:" keyword vocabulary.
 *
 * Verifies the canonical globals, the capital-letter alias derivation used for
 * typing (Previous→P, SIngle→SI, AUto→AU), hidden-but-typeable visibility, and
 * the ALL/Add disambiguation that the selection prompt relies on.
 */
describe('AcEdSelectionKeywords registry', () => {
  test('recognizes every built-in global and rejects unknown tokens', () => {
    for (const kw of ACED_SELECTION_KEYWORDS) {
      expect(acedIsSelectionKeyword(kw.global)).toBe(true)
    }
    expect(acedIsSelectionKeyword('Fence')).toBe(false)
    expect(acedIsSelectionKeyword('Group')).toBe(false)
    expect(acedIsSelectionKeyword('')).toBe(false)
  })

  test('appends hidden but enabled/typeable keywords', () => {
    const collection = new AcEdKeywordCollection()
    acedAppendSelectionKeywords(collection)

    expect(collection.count).toBe(ACED_SELECTION_KEYWORDS.length)
    for (const kw of collection.toArray()) {
      expect(kw.enabled).toBe(true)
      expect(kw.visible).toBe(false)
    }
  })

  test('typed tokens and aliases resolve to canonical globals', () => {
    const collection = new AcEdKeywordCollection()
    acedAppendSelectionKeywords(collection)

    const cases: Array<[string, string]> = [
      ['all', 'ALL'],
      ['ALL', 'ALL'],
      ['p', 'Previous'],
      ['previous', 'Previous'],
      ['l', 'Last'],
      ['u', 'Undo'],
      ['a', 'Add'],
      ['r', 'Remove'],
      ['si', 'SIngle'],
      ['w', 'Window'],
      ['c', 'Crossing'],
      ['box', 'Box'],
      ['au', 'AUto']
    ]
    for (const [input, global] of cases) {
      expect(collection.findByName(input)?.globalName).toBe(global)
    }
  })

  test('ALL wins over Add for "all" while "a" selects Add', () => {
    const collection = new AcEdKeywordCollection()
    acedAppendSelectionKeywords(collection)

    expect(collection.findByName('all')?.globalName).toBe('ALL')
    expect(collection.findByName('a')?.globalName).toBe('Add')
  })

  test('command keywords appended first win alias collisions', () => {
    const collection = new AcEdKeywordCollection()
    collection.add('Align', 'Align', 'Align')
    acedAppendSelectionKeywords(collection)

    expect(collection.findByName('a')?.globalName).toBe('Align')
  })

  test('returned built-in objects exclude a command keyword with the same global name', () => {
    // HATCH registers its own `Undo`; identity routing must not treat it as built-in.
    const collection = new AcEdKeywordCollection()
    const commandUndo = collection.add('Undo(U)', 'Undo', 'Undo')
    const builtin = new Set(acedAppendSelectionKeywords(collection))

    expect(builtin.has(commandUndo)).toBe(false)
    expect(collection.findByName('u')).toBe(commandUndo)
    expect(builtin.size).toBe(ACED_SELECTION_KEYWORDS.length)
  })
})