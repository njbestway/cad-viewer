import type {
  AcDbEntityProperties,
  AcDbEntityPropertyGroup,
  AcDbEntityRuntimeProperty
} from '@mlightcad/data-model'

/** Stable comparison key used to find values shared by all entities. */
function valueKey(value: unknown): unknown {
  return value != null && typeof value === 'object' ? String(value) : value
}

/**
 * Properties shared by every entity in the selection, in the first entity's
 * group/property order. Array properties are per entity and never shared.
 *
 * Batch convenience wrapper over {@link mlFoldCommonProperties}; an empty
 * selection yields an empty graph instead of throwing.
 */
export function mlFindCommonProperties(
  list: AcDbEntityProperties[]
): AcDbEntityProperties {
  return mlFoldCommonProperties(list) ?? { type: '', groups: [] }
}

/**
 * Streaming shared-property scan: consumes property graphs one at a time so
 * a select-all of a large drawing never retains one graph per entity. The
 * candidate set starts as the first graph's non-array properties and shrinks
 * while folding the rest, abandoning the iterable as soon as nothing is
 * shared — a mixed selection stops after a handful of entities instead of
 * building tens of thousands of property graphs.
 */
export function mlFoldCommonProperties(
  graphs: Iterable<AcDbEntityProperties>
): AcDbEntityProperties | null {
  const keyOf = (groupName: string, name: string) => `${groupName}.${name}`
  const candidates = new Map<string, AcDbEntityRuntimeProperty>()
  const values = new Map<string, unknown>()
  let first: AcDbEntityProperties | undefined

  for (const graph of graphs) {
    if (!first) {
      first = graph
      for (const g of graph.groups) {
        for (const p of g.properties) {
          // Arrays are per entity; editing them for a selection makes no sense.
          if (p.type === 'array') continue
          const key = keyOf(g.groupName, p.name)
          candidates.set(key, p)
          values.set(key, valueKey(p.accessor.get()))
        }
      }
      // Bail out before pulling the next graph: a generator only builds its
      // next element when asked, so the check must follow the fold, not lead
      // the next iteration.
      if (candidates.size === 0) break
      continue
    }
    const seen = new Set<string>()
    for (const g of graph.groups) {
      for (const p of g.properties) {
        const key = keyOf(g.groupName, p.name)
        const candidate = candidates.get(key)
        if (!candidate) continue
        seen.add(key)
        if (
          p.type !== candidate.type ||
          (p.editable !== false) !== (candidate.editable !== false) ||
          valueKey(p.accessor.get()) !== values.get(key)
        ) {
          candidates.delete(key)
          values.delete(key)
        }
      }
    }
    // A candidate the entity does not carry at all cannot be shared.
    for (const key of [...candidates.keys()]) {
      if (!seen.has(key)) {
        candidates.delete(key)
        values.delete(key)
      }
    }
    if (candidates.size === 0) break
  }

  if (!first) return null
  const groups: AcDbEntityPropertyGroup[] = []
  for (const g of first.groups) {
    const properties = g.properties.filter(p =>
      candidates.has(keyOf(g.groupName, p.name))
    )
    if (properties.length) groups.push({ groupName: g.groupName, properties })
  }
  return { type: first.type, groups }
}