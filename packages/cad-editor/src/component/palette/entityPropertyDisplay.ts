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
 * Runs as a single transposed pass: the candidate set starts as the first
 * entity's non-array properties and shrinks while walking the rest of the
 * selection, bailing out as soon as nothing is shared. The previous
 * per-candidate `list.every` with nested `find()` scans was
 * O(entities x candidates x properties), which froze the palette on
 * select-all of large drawings.
 */
export function mlFindCommonProperties(
  list: AcDbEntityProperties[]
): AcDbEntityProperties {
  const first = list[0]
  const keyOf = (groupName: string, name: string) => `${groupName}.${name}`
  const candidates = new Map<string, AcDbEntityRuntimeProperty>()
  const values = new Map<string, unknown>()

  for (const g of first.groups) {
    for (const p of g.properties) {
      // Arrays are per entity; editing them for a selection makes no sense.
      if (p.type === 'array') continue
      const key = keyOf(g.groupName, p.name)
      candidates.set(key, p)
      values.set(key, valueKey(p.accessor.get()))
    }
  }

  for (let i = 1; i < list.length && candidates.size > 0; i++) {
    const seen = new Set<string>()
    for (const g of list[i].groups) {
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
  }

  const groups: AcDbEntityPropertyGroup[] = []
  for (const g of first.groups) {
    const properties = g.properties.filter(p =>
      candidates.has(keyOf(g.groupName, p.name))
    )
    if (properties.length) groups.push({ groupName: g.groupName, properties })
  }
  return { type: first.type, groups }
}