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

/**
 * AutoCAD's Properties palette leaves Global Width blank when the polyline's
 * segment widths are not uniform. The data-model accessor falls back to 0 in
 * that case, which reads like a real zero width; surface undefined instead so
 * the float editor renders empty. `entity.properties` builds a fresh object
 * per call, so wrapping the accessor here stays local to the panel and never
 * leaks into the database or the write path.
 *
 * The width scan runs inside the wrapped getter, not at wrap time: the
 * vertices accessor hands out a full copy of the vertex array, and copying
 * every selected polyline up front froze the palette on large selections.
 */
export function mlBlankMixedConstantWidth(
  properties: AcDbEntityProperties
): AcDbEntityProperties {
  const geometry = properties.groups.find(g => g.groupName === 'geometry')
  const constantWidth = geometry?.properties.find(
    p => p.name === 'constantWidth'
  )
  const vertices = geometry?.properties.find(p => p.name === 'vertices')
  if (!constantWidth || !vertices) return properties
  const baseGet = constantWidth.accessor.get
  constantWidth.accessor = {
    ...constantWidth.accessor,
    get: () => {
      const items = vertices.accessor.get() as
        | { startWidth?: number; endWidth?: number }[]
        | undefined
      if (!items || items.length === 0) return baseGet()
      // Mirror AcDbPolyline.resolveConstantWidth: a tapered segment or
      // differing per-vertex widths mean there is no single constant width.
      let common: number | undefined
      for (const item of items) {
        const start = item.startWidth ?? 0
        const end = item.endWidth ?? 0
        if (start !== end || (common != null && common !== start)) {
          return undefined
        }
        common = start
      }
      return baseGet()
    }
  }
  return properties
}