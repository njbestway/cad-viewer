<template>
  <div class="ml-entity-properties">
    <!-- Dropdown for multiple entities. Virtualized (el-select-v2): a
         select-all of a large drawing feeds tens of thousands of options
         here, and one el-option component per entity froze the panel. -->
    <div v-if="count > 0" class="ml-entity-selector">
      <el-select-v2
        v-model="selectedIndex"
        :options="entityOptions"
        filterable
        placeholder="Select Entity"
        style="width: 100%; margin-bottom: 0.5rem"
      />
    </div>

    <!-- Properties Table -->
    <el-table
      v-if="tableRows.length"
      :data="tableRows"
      row-key="id"
      border
      default-expand-all
      :tree-props="{ children: 'children', hasChildren: 'children' }"
      :show-header="false"
      :span-method="spanMethod"
      class="ml-entity-properties-table"
    >
      <!-- Label -->
      <el-table-column
        prop="name"
        :show-overflow-tooltip="{ placement: 'top-start', showAfter: 2000 }"
      >
        <template #default="{ row }">
          <div class="ml-cell-container">
            <div :class="['ml-cell-label', { 'ml-group-row': row.isGroup }]">
              <strong v-if="row.isGroup">{{ entityPropName(row.name) }}</strong>
              <span v-else>{{ getPropertyName(row as MlDisplayPropertyRow) }}</span>
            </div>
          </div>
        </template>
      </el-table-column>

      <!-- Value -->
      <el-table-column>
        <template #default="{ row }">
          <div
            class="ml-cell-value"
            v-if="!row.isGroup"
            :key="`${row.id}:${commitVersion}`"
          >
            <!-- ===== Readonly ===== -->
            <template
              v-if="
                editsLocked ||
                (!row.__isArrayIndex && (!editable || !row.editable))
              "
            >
              <ml-color-dropdown
                v-if="row.type === 'color'"
                :model-value="colorModel(row as MlDisplayPropertyRow)"
                :display-color="resolveColorDisplay(row.accessor.get())"
                :allow-none="row.name === 'backgroundColor'"
                disabled
              />
              <span
                v-else
                :title="formatDisplayValue(row as MlDisplayPropertyRow)"
                class="ml-readonly-value"
                @dblclick="copyReadonlyValue(row as MlDisplayPropertyRow)"
              >
                {{ formatDisplayValue(row as MlDisplayPropertyRow) }}
              </span>
            </template>

            <!-- ===== Editable ===== -->
            <template v-else>
              <ml-hatch-pattern-dropdown
                v-if="isHatchPatternField(row as MlDisplayPropertyRow)"
                :model-value="String(row.accessor.get() ?? '')"
                @update:modelValue="
                  (v: string) => {
                    onPropertyChange(row as MlDisplayPropertyRow, v)
                  }
                "
              />

              <el-select
                v-else-if="row.type === 'enum'"
                :model-value="row.accessor.get()"
                @change="
                  (v: string | number) =>
                    onPropertyChange(row as MlDisplayPropertyRow, v)
                "
              >
                <el-option
                  v-for="opt in row.options || []"
                  :key="opt.value"
                  :label="entityPropEnum(opt.label)"
                  :value="opt.value"
                />
              </el-select>

              <ml-color-dropdown
                v-else-if="row.type === 'color'"
                :model-value="colorModel(row as MlDisplayPropertyRow)"
                :display-color="resolveColorDisplay(row.accessor.get())"
                :allow-none="row.name === 'backgroundColor'"
                @update:model-value="
                  (v: AcCmColor | undefined) =>
                    onPropertyChange(row as MlDisplayPropertyRow, v)
                "
              />

              <ml-layer-select
                v-else-if="isLayerField(row as MlDisplayPropertyRow)"
                :model-value="String(row.accessor.get() ?? '')"
                :options="layerOptions ?? []"
                @update:model-value="
                  (v: string) => onPropertyChange(row as MlDisplayPropertyRow, v)
                "
              />

              <ml-line-type-select
                v-else-if="row.type === 'linetype'"
                :model-value="String(row.accessor.get() ?? '')"
                @update:model-value="
                  (v: string) => onPropertyChange(row as MlDisplayPropertyRow, v)
                "
              />

              <ml-line-weight-select
                v-else-if="row.type === 'lineweight'"
                :model-value="row.accessor.get() as AcGiLineWeight"
                @update:model-value="
                  (v: AcGiLineWeight) =>
                    onPropertyChange(row as MlDisplayPropertyRow, v)
                "
              />

              <el-select
                v-else-if="isTransparencyField(row as MlDisplayPropertyRow)"
                :model-value="
                  transparencyOptionValue(row.accessor.get() as AcCmTransparency)
                "
                @change="
                  (v: string) =>
                    onTransparencyChange(row as MlDisplayPropertyRow, v)
                "
              >
                <el-option label="ByLayer" value="ByLayer" />
                <el-option label="ByBlock" value="ByBlock" />
              </el-select>

              <!-- Elevation is a Z distance: bounded to +/-1e6 and shown with
                   three decimals like the other geometry floats. -->
              <el-input-number
                v-else-if="isElevationField(row as MlDisplayPropertyRow)"
                :controls="false"
                :model-value="row.accessor.get()"
                :min="-1000000"
                :max="1000000"
                :step="0.1"
                :precision="3"
                @change="
                  (v: number | undefined) => {
                    if (v != null) {
                      onPropertyChange(
                        row as MlDisplayPropertyRow,
                        clampNumber(v, -1000000, 1000000, 3)
                      )
                    }
                  }
                "
              />

              <!-- Linetype scale must stay positive; bound it and keep three
                   decimals so raw doubles never overflow the narrow box. -->
              <el-input-number
                v-else-if="isLinetypeScaleField(row as MlDisplayPropertyRow)"
                :controls="false"
                :model-value="row.accessor.get()"
                :min="0.001"
                :max="10000"
                :step="0.1"
                :precision="3"
                @change="
                  (v: number | undefined) => {
                    if (v != null) {
                      onPropertyChange(
                        row as MlDisplayPropertyRow,
                        clampNumber(v, 0.001, 10000, 3)
                      )
                    }
                  }
                "
              />

              <el-select
                v-else-if="isBooleanChoiceField(row as MlDisplayPropertyRow)"
                :model-value="row.accessor.get()"
                @change="
                  (v: boolean) =>
                    onPropertyChange(row as MlDisplayPropertyRow, v)
                "
              >
                <el-option :label="entityPropEnum('Yes')" :value="true" />
                <el-option :label="entityPropEnum('No')" :value="false" />
              </el-select>

              <el-input-number
                v-else-if="row.type === 'int'"
                controls-position="right"
                :model-value="row.accessor.get()"
                :min="row.__min"
                :max="row.__max"
                :step="1"
                :precision="0"
                @change="
                  (v: number | undefined) => {
                    if (row.__isArrayIndex) {
                      if (!editsLocked) row.accessor.set?.(v)
                    } else {
                      onPropertyChange(row as MlDisplayPropertyRow, v)
                    }
                  }
                "
              />

              <!-- Hatch angles are stored in radians but shown/edited in
                   degrees, matching the ribbon and AutoCAD's palette. -->
              <el-input-number
                v-else-if="isAngleField(row as MlDisplayPropertyRow)"
                controls-position="right"
                :model-value="radiansToDegrees(row.accessor.get() as number)"
                :step="1"
                :precision="2"
                @change="
                  (v: number | undefined) => {
                    if (v != null) {
                      onPropertyChange(
                        row as MlDisplayPropertyRow,
                        degreesToRadians(v)
                      )
                    }
                  }
                "
              />

              <el-input-number
                v-else-if="row.type === 'float'"
                controls-position="right"
                :model-value="row.accessor.get()"
                :step="0.1"
                :precision="3"
                @change="
                  (v: number | undefined) =>
                    onPropertyChange(row as MlDisplayPropertyRow, v)
                "
              />

              <!-- Commit on Enter/blur so one edit is one undo step. -->
              <el-input
                v-else
                :model-value="
                  drafts[row.id] ?? String(row.accessor.get() ?? '')
                "
                @update:modelValue="(v: string) => (drafts[row.id] = v)"
                @change="
                  (v: string) => onPropertyChange(row as MlDisplayPropertyRow, v)
                "
              />
            </template>
          </div>
        </template>
      </el-table-column>
    </el-table>

    <div v-else class="ml-no-entity-selected">
      {{
        t('main.toolPalette.entityProperties.propertyPanel.noEntitySelected')
      }}
    </div>
  </div>
</template>

<script setup lang="ts">
import {
  AcCmColor,
  AcCmTransparency,
  AcDbDatabase,
  AcDbEntityProperties,
  AcDbEntityRuntimeProperty,
  AcGiLineWeight,
  log
} from '@mlightcad/data-model'
import {
  ElInput,
  ElInputNumber,
  ElMessage,
  ElOption,
  ElSelect,
  ElSelectV2,
  ElTable,
  ElTableColumn
} from 'element-plus'
import { computed, reactive, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'

import { entityPropEnum, entityPropName } from '../../locale'
import { MlColorDropdown, MlHatchPatternDropdown, MlLayerSelect, MlLineTypeSelect, MlLineWeightSelect } from '../common'
import type { MlEntityPropertyUpdate } from './entityPropertyEdit'

const { t } = useI18n()

/* ================= props / emits ================= */

/**
 * Layer entry consumed by {@link MlLayerSelect} for the layer property row.
 * Structurally matches the option shape the select component expects.
 */
interface MlLayerOption {
  value: string
  name: string
  cssColor: string
  isOn: boolean
  isLocked: boolean
  isFrozen: boolean
  lineType?: string
}

const props = defineProps<{
  /**
   * Number of selected entities. The panel receives lightweight selector
   * rows plus on-demand graph builders instead of one full property graph
   * per entity: building every graph up front froze the panel on select-all
   * of a large drawing.
   */
  entityCount?: number
  /** Cheap `type(handle)` labels aligned with the selection order. */
  entityLabels?: string[]
  /** Shared-properties view folded across the whole selection. */
  commonProperties?: AcDbEntityProperties | null
  /** Builds the full graph of one entity, only when it is shown. */
  getEntityProperties?: (index: number) => AcDbEntityProperties | null
  /** True when any selected entity sits on a locked layer. */
  anyLocked?: boolean
  /** Lock state of one entity, for the single-entity view. */
  isEntityLocked?: (index: number) => boolean
  editable?: boolean
  /**
   * Active document database, used to resolve ByLayer colors into the
   * concrete layer swatch shown in the color dropdown. Optional so the panel
   * still renders (falling back to the neutral placeholder) when unavailable.
   */
  database?: AcDbDatabase | null
  /**
   * Render-ready layer entries for the layer dropdown, supplied by the host
   * (which owns the reactive layer list). Optional so the row falls back to a
   * plain text editor when unavailable.
   */
  layerOptions?: MlLayerOption[]
}>()

const emit = defineEmits<{
  (e: 'update-property', payload: MlEntityPropertyUpdate): void
}>()

/* ================= state ================= */

const selectedIndex = ref(-1)
const arrayIndexMap = ref<Record<string, number>>({})

/**
 * 🔑 Forces rebuild of array property rows
 */
const arrayRebuildVersion = ref(0)

/**
 * Bumped after every committed edit so value editors remount and show what
 * the entity really holds (an edit may be rejected or normalized).
 */
const commitVersion = ref(0)

/** Uncommitted text of string editors, keyed by row id. */
const drafts = reactive<Record<string, string | undefined>>({})

const count = computed(() => props.entityCount ?? 0)

const editsLocked = computed(() => {
  if (count.value === 0) return false
  if (count.value === 1) return props.isEntityLocked?.(0) ?? false
  if (selectedIndex.value >= 0)
    return props.isEntityLocked?.(selectedIndex.value) ?? false
  return props.anyLocked ?? false
})

const activeEntityProperties = computed<AcDbEntityProperties | null>(() => {
  if (count.value === 1) return props.getEntityProperties?.(0) ?? null
  if (count.value > 1) {
    return selectedIndex.value >= 0
      ? (props.getEntityProperties?.(selectedIndex.value) ?? null)
      : (props.commonProperties ?? null)
  }
  return null
})

/**
 * Flat option list for the virtualized entity selector: the shared-properties
 * entry (-1) followed by one prebuilt `type(handle)` label per selected
 * entity. Labels come from the host's cheap selection pass — no property
 * graph is built to render the dropdown.
 */
const entityOptions = computed(() => {
  const labels = props.entityLabels ?? []
  const options = [
    {
      value: -1,
      label: t(
        'main.toolPalette.entityProperties.propertyPanel.multipleEntitySelected',
        { count: labels.length }
      )
    }
  ]
  for (let idx = 0; idx < labels.length; idx++) {
    options.push({ value: idx, label: labels[idx] })
  }
  return options
})

watch(count, value => {
  if (selectedIndex.value >= value) selectedIndex.value = -1
})

// Drafts belong to the rows of the entity they were typed for.
watch([activeEntityProperties, selectedIndex], () => {
  for (const key of Object.keys(drafts)) delete drafts[key]
})

/* ================= row types ================= */

interface MlDisplayRowBase {
  id: string
  name: string
  isGroup: boolean
}

type MlDisplayPropertyRow = MlDisplayRowBase &
  AcDbEntityRuntimeProperty & {
    __groupName?: string
    __min?: number
    __max?: number
    __isArrayIndex?: boolean
    __arrayItemName?: string
    __arrayItemIndex?: number
  }

type MlDisplayGroupRow = MlDisplayRowBase & {
  isGroup: true
  children: MlDisplayPropertyRow[]
}

type MlDisplayRow = MlDisplayGroupRow | MlDisplayPropertyRow

/* ================= helpers ================= */

function isArrayProperty(p: AcDbEntityRuntimeProperty): boolean {
  return p.type === 'array' && !!p.itemSchema
}

function arrayKey(group: string, prop: string) {
  return `${group}.${prop}`
}

/* ================= formatting ================= */

function getPropertyName(row: MlDisplayPropertyRow): string {
  // Element Plus evaluates every `el-table-column` default slot once with a
  // dummy scope (`{ row: {}, column: {}, $index: -1 }`) while collecting
  // nested columns; ignore that placeholder row.
  if (row == null || row.name == null) return ''
  return row.skipTranslation ? row.name : entityPropName(row.name)
}

function formatDisplayValue(row: MlDisplayPropertyRow): string {
  // Placeholder row from el-table-column collection (see getPropertyName).
  if (row == null || row.accessor == null) return ''
  const v = row.accessor.get()
  if (typeof v === 'boolean') {
    return entityPropEnum(v ? 'Yes' : 'No')
  }
  switch (row.type) {
    case 'enum':
      return entityPropEnum(row.options?.find(o => o.value === v)?.label ?? '')
    case 'color':
      return (v as AcCmColor | undefined)?.toString() ?? ''
    case 'lineweight':
      return AcGiLineWeight[v as number]
    case 'transparency':
      return (v as AcCmTransparency).toString()
    case 'float':
      // Read-only computed statistics (diameter / perimeter / area, lengths,
      // ...) carry raw double precision; show two decimals like CAD palettes.
      if (isAngleField(row) && typeof v === 'number' && Number.isFinite(v)) {
        return radiansToDegrees(v).toFixed(2)
      }
      if (
        (isLinetypeScaleField(row) || isElevationField(row)) &&
        typeof v === 'number' &&
        Number.isFinite(v)
      ) {
        return v.toFixed(3)
      }
      return typeof v === 'number' && Number.isFinite(v)
        ? v.toFixed(2)
        : v != null
          ? String(v)
          : ''
    default:
      return v != null ? String(v) : ''
  }
}

async function copyReadonlyValue(row: MlDisplayPropertyRow) {
  const value = formatDisplayValue(row)

  try {
    await navigator.clipboard.writeText(value)
    ElMessage({
      message: t(
        'main.toolPalette.entityProperties.propertyPanel.propValCopied'
      ),
      grouping: true,
      type: 'success'
    })
  } catch (e) {
    log.error(e)
    ElMessage({
      message: t(
        'main.toolPalette.entityProperties.propertyPanel.failedToCopyPropVal'
      ),
      grouping: true,
      type: 'error'
    })
  }
}

/* ================= color display ================= */

/**
 * Layer name of the entity currently shown in the table, used to resolve
 * ByLayer colors. Returns undefined for merged multi-entity views where the
 * layer differs across the selection.
 */
function activeLayerName(): string | undefined {
  const layerProp = activeEntityProperties.value?.groups
    .find(group => group.groupName === 'general')
    ?.properties.find(item => item.name === 'layer')
  const value = layerProp?.accessor.get()
  return typeof value === 'string' ? value : undefined
}

/**
 * Resolves the concrete swatch color shown next to a color property. A
 * ByLayer color has no intrinsic RGB, so it is resolved through the entity's
 * layer (mirrors the ribbon property dropdown); ByBlock and unresolved layers
 * fall back to the neutral placeholders used across the UI.
 */
function resolveColorDisplay(color?: AcCmColor): string {
  if (!color) return ''
  if (color.isByLayer) {
    const layerName = activeLayerName()
    const layerColor = layerName
      ? props.database?.tables.layerTable.getAt(layerName)?.color
      : undefined
    return layerColor?.cssColor || '#7b8794'
  }
  if (color.isByBlock) return '#a0a8b8'
  return color.cssColor || '#7b8794'
}

/* ================= rows ================= */

const tableRows = computed<MlDisplayRow[]>(() => {
  // 🔑 dependency to force rebuild when array index changes
  arrayRebuildVersion.value

  const entity = activeEntityProperties.value
  if (!entity) return []
  return expandEntity(entity)
})

function isHatchPatternField(row: MlDisplayPropertyRow) {
  if (row.__isArrayIndex) return false
  if (activeEntityProperties.value?.type.toLowerCase() !== 'hatch') return false
  const propertyName = row.name.toLowerCase()
  return propertyName === 'patternname' || propertyName === 'pattern'
}

/**
 * The `layer` general property is edited through the layer dropdown instead
 * of a free-text box. data-model 1.16.x exposes it with the dedicated
 * `'layer'` type (older versions used `'string'`); accept both so the
 * dropdown branch keeps hitting across upstream merges.
 */
function isLayerField(row: MlDisplayPropertyRow) {
  return (
    (row.type === 'layer' || row.type === 'string') && row.name === 'layer'
  )
}

/**
 * `linetypeScale` is shown as a plain numeric text box (no spinner) that only
 * accepts valid decimal values, unlike the other float geometry fields.
 */
function isLinetypeScaleField(row: MlDisplayPropertyRow) {
  return row.type === 'float' && row.name === 'linetypeScale'
}

/**
 * Hatch pattern / gradient angles are stored in radians on the entity but
 * presented in degrees (ribbon + AutoCAD palette semantics).
 */
function isAngleField(row: MlDisplayPropertyRow) {
  return (
    row.type === 'float' &&
    (row.name === 'patternAngle' || row.name === 'gradientAngle')
  )
}

function radiansToDegrees(v: number) {
  return (v * 180) / Math.PI
}

function degreesToRadians(v: number) {
  return (v * Math.PI) / 180
}

/** Clamps to [min, max] and rounds to `dp` decimals before writing back. */
function clampNumber(v: number, min: number, max: number, dp: number) {
  const clamped = Math.max(min, Math.min(max, v))
  const factor = 10 ** dp
  return Math.round(clamped * factor) / factor
}

/**
 * Color editors receive a clone so the dropdown's model-value watch sees a
 * new identity after external edits (ribbon / undo). The entity getter
 * returns a live instance mutated in place, which would leave the selected
 * label stale while only the swatch (display-color) refreshes.
 */
function colorModel(row: MlDisplayPropertyRow): AcCmColor | undefined {
  const color = row.accessor.get() as AcCmColor | undefined
  return color?.clone()
}

/**
 * `elevation` is a geometry distance that should accept decimals, so it uses a
 * plain numeric box (no spinner) like `linetypeScale` rather than the generic
 * float editor.
 */
function isElevationField(row: MlDisplayPropertyRow) {
  return row.type === 'float' && row.name === 'elevation'
}

/**
 * Transparency only exposes the ByLayer / ByBlock inheritance modes here, so
 * it is edited through a dropdown instead of the free-text box it would
 * otherwise fall into. By-alpha values map to no option (empty selection).
 */
function isTransparencyField(row: MlDisplayPropertyRow) {
  return !row.__isArrayIndex && row.type === 'transparency'
}

function transparencyOptionValue(t?: AcCmTransparency): string {
  if (!t) return 'ByLayer'
  if (t.isByLayer) return 'ByLayer'
  if (t.isByBlock) return 'ByBlock'
  return ''
}

function onTransparencyChange(row: MlDisplayPropertyRow, method: string) {
  onPropertyChange(row, AcCmTransparency.fromString(method))
}

/**
 * Whether the row is a boolean choice rendered as a Yes/No dropdown. Besides
 * real `boolean` properties, the data model mislabels some boolean flags (for
 * example the polyline `closed` flag) as `float` while their accessor still
 * get/sets a boolean, so detect those by the returned value type.
 */
function isBooleanChoiceField(row: MlDisplayPropertyRow): boolean {
  if (row.__isArrayIndex) return false
  return row.type === 'boolean' || typeof row.accessor.get() === 'boolean'
}

function expandEntity(entity: AcDbEntityProperties): MlDisplayRow[] {
  return entity.groups.map((group, gi) => {
    const children: MlDisplayPropertyRow[] = []

    group.properties.forEach((prop, pi) => {
      // The handle is an internal identifier with little editing value; it is
      // surfaced in the entity selector at the top (type + handle) instead of
      // occupying a table row.
      if (group.groupName === 'general' && prop.name === 'handle') return

      if (!isArrayProperty(prop)) {
        children.push({
          ...prop,
          id: `g-${gi}-p-${pi}`,
          isGroup: false,
          __groupName: group.groupName
        })
        return
      }

      const arr = prop.accessor.get() as unknown[]
      const key = arrayKey(group.groupName, prop.name)

      if (!arrayIndexMap.value[key]) arrayIndexMap.value[key] = 1

      arrayIndexMap.value[key] = Math.min(
        Math.max(1, arrayIndexMap.value[key]),
        arr.length
      )

      /* ===== index row (always editable) ===== */
      children.push({
        id: `g-${gi}-p-${pi}-index`,
        name: prop.name,
        type: 'int',
        editable: true,
        isGroup: false,
        __groupName: group.groupName,
        __isArrayIndex: true,
        __min: 1,
        __max: arr.length,
        accessor: {
          get: () => arrayIndexMap.value[key],
          set: (v: number) => {
            const newIndex = Math.min(Math.max(1, v), arr.length)
            if (arrayIndexMap.value[key] !== newIndex) {
              arrayIndexMap.value[key] = newIndex
              arrayRebuildVersion.value++ // 🔥 force rebuild
            }
          }
        }
      } as MlDisplayPropertyRow)

      const element = arr[arrayIndexMap.value[key] - 1] as Record<
        string,
        unknown
      >
      if (!element) return

      /* ===== element property rows ===== */
      if (prop.itemSchema) {
        const itemIndex = arrayIndexMap.value[key] - 1
        for (const itemProp of prop.itemSchema.properties) {
          children.push({
            id: `g-${gi}-p-${pi}-${itemProp.name}`,
            name: itemProp.name,
            type: itemProp.type,
            editable: itemProp.editable,
            isGroup: false,
            __groupName: group.groupName,
            __arrayItemName: prop.name,
            __arrayItemIndex: itemIndex,
            accessor: {
              get: () => element[itemProp.name],
              set: (v: unknown) => {
                element[itemProp.name] = v
              }
            }
          })
        }
      }
    })

    return {
      id: `group-${gi}`,
      name: group.groupName,
      isGroup: true,
      children
    }
  })
}

/* ================= common props ================= */

/**
 * span-method for group rows
 */
const spanMethod = ({
  row,
  columnIndex
}: {
  row: MlDisplayRow
  columnIndex: number
}) => {
  if (row.isGroup) {
    return columnIndex === 0 ? [1, 2] : [0, 0]
  }
  return [1, 1]
}

/**
 * Emits an edit. The palette never writes to entities itself: the owner
 * applies the change inside an undoable database edit.
 */
function onPropertyChange(row: MlDisplayPropertyRow, newValue: unknown) {
  delete drafts[row.id]
  commitVersion.value++
  if (editsLocked.value || row.__isArrayIndex) return

  const entityIndex = count.value > 1 ? selectedIndex.value : 0

  // Array element rows (e.g. polyline vertices): build the whole array with
  // one item changed so the host writes it through the array property's
  // setter in a single undo step. The data model hands out element copies,
  // so clone them before mutating.
  if (row.__arrayItemName != null && row.__arrayItemIndex != null) {
    const arrayProp = activeEntityProperties.value?.groups
      .find(g => g.groupName === row.__groupName)
      ?.properties.find(p => p.name === row.__arrayItemName)
    const source = arrayProp?.accessor.get() as unknown[] | undefined
    if (!source) return
    const items = source.map(item =>
      item != null && typeof item === 'object' ? { ...item } : item
    ) as Record<string, unknown>[]
    if (!items[row.__arrayItemIndex]) return
    items[row.__arrayItemIndex][row.name] = newValue
    emit('update-property', {
      groupName: row.__groupName ?? '',
      propertyName: row.__arrayItemName,
      newValue: items,
      entityIndex
    })
    return
  }

  emit('update-property', {
    groupName: row.__groupName ?? '',
    propertyName: row.name,
    newValue,
    entityIndex
  })
}
</script>

<style scoped>
::v-deep(.el-table__placeholder) {
  width: 0px;
}

::v-deep(.el-table .cell) {
  display: flex;
}

::v-deep(.ml-cell-value > *) {
  width: 100%;
}

.ml-entity-properties {
  padding: 5px;
  flex: 1;
  min-height: 0;
  min-width: 0;
  width: 100%;
  box-sizing: border-box;
  overflow-x: hidden;
  overflow-y: auto;
}

.ml-entity-properties-table {
  width: 100%;
  max-width: 100%;
}

.ml-entity-properties-table ::v-deep(.el-scrollbar__wrap) {
  overflow-x: hidden;
}

.ml-entity-properties-table ::v-deep(.el-scrollbar__bar.is-horizontal) {
  display: none;
}

.ml-cell-container {
  display: flex;
  align-items: center;
  width: 100%;
  min-width: 0;
  line-height: 1;
}

.ml-cell-label {
  font-weight: normal;
  width: 100%;
  min-width: 0;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.ml-group-row {
  font-weight: 600;
}

.ml-cell-value {
  width: 100%;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.ml-readonly-value {
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.ml-no-entity-selected {
  display: flex;
  justify-content: center;
  align-items: center;
  text-align: center;
  font-style: italic;
  font-size: 0.875rem;
  padding: 0.5rem;
}
</style>
