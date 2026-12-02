import { AcApDocManager, AcEdSelectionFilter } from '@mlightcad/cad-simple-viewer'
import { AcDbObjectId } from '@mlightcad/data-model'

import {
  buildSelectionFilter,
  collectSourceItems,
  type MlQuickSelectApplyTo,
  type MlQuickSelectOperator,
  type MlQuickSelectProperty,
  type MlQuickSelectSelectionMode
} from './useQuickSelect'

/** One FILTER condition row (property / operator / value). */
export interface MlFilterCondition {
  property: MlQuickSelectProperty
  operator: MlQuickSelectOperator
  value: string
}

/**
 * How multiple conditions combine: `and` requires every condition to match
 * (one merged AcEdSelectionFilter), `or` accepts any (union of per-condition
 * matches). AutoCAD FILTER nests groups; this flat list covers the common
 * cases without a tree editor.
 */
export type MlFilterCombinator = 'and' | 'or'

/** Full criteria payload for the FILTER dialog. */
export interface MlFilterCriteria {
  applyTo: MlQuickSelectApplyTo
  combinator: MlFilterCombinator
  conditions: MlFilterCondition[]
  selectionMode: MlQuickSelectSelectionMode
}

/** Result of a FILTER execution. */
export interface MlFilterResult {
  sourceCount: number
  matchedCount: number
  matchedIds: AcDbObjectId[]
}

/** Conditions with a usable value; empty rows never constrain the match. */
function usableConditions(conditions: MlFilterCondition[]) {
  return conditions.filter(condition => condition.value.trim() !== '')
}

/**
 * Ids satisfying the criteria, evaluated against the same source scope as
 * Quick Select. AND merges every clause into one predicate (the engine
 * requires all clauses); OR unions per-condition matches.
 */
export function matchFilterIds(criteria: MlFilterCriteria): AcDbObjectId[] {
  const conditions = usableConditions(criteria.conditions)
  if (conditions.length === 0) return []
  const source = collectSourceItems(criteria.applyTo)
  const filters = conditions.map(condition =>
    buildSelectionFilter({ ...condition, objectType: undefined })
  )
  const matched =
    criteria.combinator === 'and'
      ? new AcEdSelectionFilter(
          filters.flatMap(filter => filter.typedValues)
        )
      : undefined
  return source
    .filter(item =>
      matched
        ? matched.matches(item.entity)
        : filters.some(filter => filter.matches(item.entity))
    )
    .map(item => item.id)
}

/** Live preview count for the dialog (no selection mutation). */
export function getFilterMatchedCount(criteria: MlFilterCriteria): number {
  return matchFilterIds(criteria).length
}

/** Source count shown alongside the preview. */
export function getFilterSourceCount(applyTo: MlQuickSelectApplyTo): number {
  return collectSourceItems(applyTo).length
}

/**
 * Executes FILTER and applies the matched ids to the active selection set
 * with the same set / add / remove semantics as Quick Select.
 */
export function applySelectionFilter(
  criteria: MlFilterCriteria
): MlFilterResult {
  const sourceCount = getFilterSourceCount(criteria.applyTo)
  const matchedIds = matchFilterIds(criteria)
  const selectionSet = AcApDocManager.instance.curView.selectionSet

  switch (criteria.selectionMode) {
    case 'set': {
      selectionSet.clear()
      if (matchedIds.length > 0) selectionSet.add(matchedIds)
      break
    }
    case 'add': {
      const unique = matchedIds.filter(id => !selectionSet.has(id))
      if (unique.length > 0) selectionSet.add(unique)
      break
    }
    case 'remove': {
      const existing = matchedIds.filter(id => selectionSet.has(id))
      if (existing.length > 0) selectionSet.delete(existing)
      break
    }
    default:
      break
  }

  return { sourceCount, matchedCount: matchedIds.length, matchedIds }
}