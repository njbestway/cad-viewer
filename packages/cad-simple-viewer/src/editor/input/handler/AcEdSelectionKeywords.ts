import type { AcEdKeyword } from '../prompt/AcEdKeyword.js'
import { AcEdKeywordCollection } from '../prompt/AcEdKeywordCollection.js'

/**
 * Behavior class of a built-in selection keyword.
 *
 * - `operation`: mutates the selection set immediately (ALL/Previous/Last/Undo).
 * - `mode`: switches how subsequent picks behave (Add/Remove/Window/Crossing/
 *   Box/Auto/Single/Multiple).
 */
export type AcEdSelectionKeywordCategory = 'operation' | 'mode'

/**
 * One built-in AutoCAD "Select objects:" keyword.
 *
 * `global` is the canonical English token used for dispatch; its capitalization
 * also derives the typed alias ({@link AcEdKeyword.alias}), e.g. `Previous`→P,
 * `SIngle`→SI, `AUto`→AU. `token` is the short language-neutral label/typed name.
 */
export interface AcEdSelectionKeywordDef {
  global: string
  token: string
  category: AcEdSelectionKeywordCategory
}

/**
 * Built-in selection keywords consumed internally by the selection prompt.
 *
 * These are command-line global tokens (always English, language-neutral like
 * other AutoCAD global keywords). They modify the selection set and keep the
 * prompt alive, unlike command-registered keywords which terminate the prompt
 * with a `Keyword` result. They are hidden (no chips) so the prompt stays clean
 * like AutoCAD's "Select objects:", but remain typeable via global name, local
 * token, or capital-letter alias.
 *
 * Polygon/fence keywords (Fence/WP/CP/Group) and deferred-highlight `Multiple`
 * are intentionally excluded here; they require nested point acquisition or
 * highlight deferral and are delivered in a later phase.
 */
export const ACED_SELECTION_KEYWORDS: readonly AcEdSelectionKeywordDef[] = [
  { global: 'ALL', token: 'ALL', category: 'operation' },
  { global: 'Previous', token: 'P', category: 'operation' },
  { global: 'Last', token: 'L', category: 'operation' },
  { global: 'Undo', token: 'U', category: 'operation' },
  { global: 'Add', token: 'A', category: 'mode' },
  { global: 'Remove', token: 'R', category: 'mode' },
  { global: 'SIngle', token: 'SI', category: 'mode' },
  { global: 'Window', token: 'W', category: 'mode' },
  { global: 'Crossing', token: 'C', category: 'mode' },
  { global: 'Box', token: 'BOX', category: 'mode' },
  { global: 'AUto', token: 'AU', category: 'mode' }
]

const BUILTIN_GLOBALS = new Set(ACED_SELECTION_KEYWORDS.map(kw => kw.global))

/**
 * Whether a resolved global keyword token is a built-in selection keyword that
 * the selection prompt must consume internally rather than bubble to a command.
 */
export function acedIsSelectionKeyword(globalName: string): boolean {
  return BUILTIN_GLOBALS.has(globalName)
}

/**
 * Appends the hidden built-in selection keywords to a prompt keyword collection
 * and returns the added keyword objects.
 *
 * Command-registered keywords should be appended separately (and stay visible);
 * `findByName` matches enabled keywords regardless of visibility, so the hidden
 * built-ins remain typeable without cluttering the prompt with chips.
 *
 * The returned objects let callers route by keyword *identity* rather than by
 * global name: a command may register its own keyword with the same global name
 * as a built-in (e.g. HATCH registers `Undo`), and because command keywords are
 * added first, `findByName` resolves to the command's object — which must NOT be
 * treated as built-in. Membership in this returned set is the source of truth.
 */
export function acedAppendSelectionKeywords(
  collection: AcEdKeywordCollection
): AcEdKeyword[] {
  const added: AcEdKeyword[] = []
  for (const kw of ACED_SELECTION_KEYWORDS) {
    // add(displayName, globalName, localName, enabled, visible)
    added.push(collection.add(kw.token, kw.global, kw.token, true, false))
  }
  return added
}