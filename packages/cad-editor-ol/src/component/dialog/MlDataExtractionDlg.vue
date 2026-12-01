<template>
  <ml-base-dialog
    v-model:modelValue="visible"
    :title="t('dialog.dataExtractionDlg.title')"
    :width="760"
    @open="handleOpen"
    @ok="handleExportExcel"
  >
    <div class="ml-dataextraction-dlg">
      <p class="ml-dataextraction-hint">
        {{ t('dialog.dataExtractionDlg.hint') }}
      </p>

      <div class="ml-dataextraction-options">
        <div class="ml-dataextraction-field">
          <span class="ml-dataextraction-label">
            {{ t('dialog.dataExtractionDlg.scope') }}
          </span>
          <el-radio-group v-model="scope">
            <el-radio value="drawing">
              {{ t('dialog.dataExtractionDlg.scopeDrawing') }}
            </el-radio>
            <el-radio value="selection" :disabled="selectionIds.length === 0">
              {{ t('dialog.dataExtractionDlg.scopeSelection') }}
            </el-radio>
          </el-radio-group>
        </div>

        <div class="ml-dataextraction-field">
          <span class="ml-dataextraction-label">
            {{ t('dialog.dataExtractionDlg.aggregate') }}
          </span>
          <el-switch v-model="aggregate" />
        </div>
      </div>

      <div class="ml-dataextraction-field">
        <span class="ml-dataextraction-label">
          {{ t('dialog.dataExtractionDlg.types') }}
        </span>
        <el-checkbox-group v-model="checkedTypes" class="ml-dataextraction-checks">
          <el-checkbox
            v-for="typeName in availableTypes"
            :key="typeName"
            :value="typeName"
          >
            {{ typeName }}
          </el-checkbox>
        </el-checkbox-group>
      </div>

      <div class="ml-dataextraction-field">
        <span class="ml-dataextraction-label">
          {{ t('dialog.dataExtractionDlg.columns') }}
        </span>
        <el-checkbox-group v-model="checkedColumns" class="ml-dataextraction-checks">
          <el-checkbox
            v-for="column in COLUMN_ORDER"
            :key="column"
            :value="column"
            :disabled="aggregate && !AGGREGATE_COLUMNS.includes(column)"
          >
            {{ columnLabel(column) }}
          </el-checkbox>
        </el-checkbox-group>
      </div>

      <div class="ml-dataextraction-preview-toolbar">
        <span class="ml-dataextraction-summary">
          {{ t('dialog.dataExtractionDlg.rowCount', { count: rows.length }) }}
        </span>
        <el-button type="primary" :disabled="rows.length === 0" @click="handleExportExcel">
          {{ t('dialog.dataExtractionDlg.exportExcel') }}
        </el-button>
        <el-button :disabled="rows.length === 0" @click="handleExportCsv">
          {{ t('dialog.dataExtractionDlg.exportCsv') }}
        </el-button>
      </div>

      <div v-if="rows.length === 0" class="ml-dataextraction-empty">
        {{ t('dialog.dataExtractionDlg.empty') }}
      </div>
      <el-table
        v-else
        :data="previewRows"
        size="small"
        height="240"
        border
        class="ml-dataextraction-table"
      >
        <el-table-column
          v-for="column in activeColumns"
          :key="column"
          :label="columnLabel(column)"
          :prop="column"
          min-width="90"
          show-overflow-tooltip
        />
      </el-table>
      <p v-if="rows.length > PREVIEW_LIMIT" class="ml-dataextraction-limit">
        {{ t('dialog.dataExtractionDlg.previewLimit', { count: PREVIEW_LIMIT }) }}
      </p>
    </div>
  </ml-base-dialog>
</template>

<script setup lang="ts">
import { AcApDocManager } from '@mlightcad/cad-simple-viewer'
import {
  ElButton,
  ElCheckbox,
  ElCheckboxGroup,
  ElMessage,
  ElRadio,
  ElRadioGroup,
  ElSwitch,
  ElTable,
  ElTableColumn
} from 'element-plus'
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'

import {
  aggregateExtractionRows,
  collectExtractionRows,
  DEFAULT_EXTRACTION_COLUMNS,
  extractionDatabase,
  extractionTypes,
  type MlExtractionColumn,
  type MlExtractionRow
} from '../../composable/useDataExtraction'
import {
  mlBuildCsv,
  mlBuildXlsx,
  mlDownloadBlob,
  type MlSheetCell
} from '../../util/mlSpreadsheet'
import MlBaseDialog from '../common/MlBaseDialog.vue'

const { t } = useI18n()
const visible = defineModel<boolean>('modelValue', { default: false })

const PREVIEW_LIMIT = 200

const COLUMN_ORDER: MlExtractionColumn[] = [
  'type',
  'layer',
  'blockName',
  'attributes',
  'count',
  'length',
  'area',
  'radius',
  'diameter',
  'text',
  'positionX',
  'positionY',
  'positionZ',
  'color',
  'lineType',
  'handle'
]

/** Columns that survive aggregation (group keys + count + sums). */
const AGGREGATE_COLUMNS: MlExtractionColumn[] = [
  'type',
  'layer',
  'blockName',
  'count',
  'length',
  'area'
]

const scope = ref<'drawing' | 'selection'>('drawing')
const aggregate = ref(true)
const checkedTypes = ref<string[]>([])
const checkedColumns = ref<MlExtractionColumn[]>([
  ...DEFAULT_EXTRACTION_COLUMNS
])
const allRows = ref<MlExtractionRow[]>([])
const selectionIds = ref<string[]>([])

// Static keys keep @intlify/vue-i18n/no-dynamic-keys satisfied.
function columnLabel(column: MlExtractionColumn): string {
  switch (column) {
    case 'type':
      return t('dialog.dataExtractionDlg.col.type')
    case 'layer':
      return t('dialog.dataExtractionDlg.col.layer')
    case 'blockName':
      return t('dialog.dataExtractionDlg.col.blockName')
    case 'attributes':
      return t('dialog.dataExtractionDlg.col.attributes')
    case 'count':
      return t('dialog.dataExtractionDlg.col.count')
    case 'length':
      return t('dialog.dataExtractionDlg.col.length')
    case 'area':
      return t('dialog.dataExtractionDlg.col.area')
    case 'radius':
      return t('dialog.dataExtractionDlg.col.radius')
    case 'diameter':
      return t('dialog.dataExtractionDlg.col.diameter')
    case 'text':
      return t('dialog.dataExtractionDlg.col.text')
    case 'positionX':
      return t('dialog.dataExtractionDlg.col.positionX')
    case 'positionY':
      return t('dialog.dataExtractionDlg.col.positionY')
    case 'positionZ':
      return t('dialog.dataExtractionDlg.col.positionZ')
    case 'color':
      return t('dialog.dataExtractionDlg.col.color')
    case 'lineType':
      return t('dialog.dataExtractionDlg.col.lineType')
    case 'handle':
      return t('dialog.dataExtractionDlg.col.handle')
  }
}

const availableTypes = computed(() => extractionTypes(allRows.value))

const rows = computed(() => {
  const typeSet = new Set(checkedTypes.value)
  const filtered = allRows.value.filter(row => typeSet.has(row.type))
  return aggregate.value ? aggregateExtractionRows(filtered) : filtered
})

const activeColumns = computed(() =>
  COLUMN_ORDER.filter(
    column =>
      checkedColumns.value.includes(column) &&
      (!aggregate.value || AGGREGATE_COLUMNS.includes(column))
  )
)

/** Flat records for el-table / export, rounding quantities for readability. */
const flatRows = computed<Record<string, MlSheetCell>[]>(() =>
  rows.value.map(row => {
    const record: Record<string, MlSheetCell> = {}
    for (const column of activeColumns.value) {
      let value = row.values[column]
      if (column === 'count' && value == null) value = 1
      if (
        typeof value === 'number' &&
        (column === 'length' ||
          column === 'area' ||
          column === 'radius' ||
          column === 'diameter' ||
          column === 'positionX' ||
          column === 'positionY' ||
          column === 'positionZ')
      ) {
        value = Math.round(value * 10000) / 10000
      }
      record[column] = value
    }
    return record
  })
)

const previewRows = computed(() => flatRows.value.slice(0, PREVIEW_LIMIT))

function refresh() {
  const db = extractionDatabase()
  if (!db) {
    allRows.value = []
    return
  }
  selectionIds.value =
    AcApDocManager.instance.curView?.selectionSet.ids ?? []
  allRows.value = collectExtractionRows(
    db,
    scope.value === 'selection' ? selectionIds.value : undefined
  )
  const types = extractionTypes(allRows.value)
  const valid = new Set(types)
  checkedTypes.value =
    checkedTypes.value.length === 0
      ? types
      : checkedTypes.value.filter(type => valid.has(type))
}

function handleOpen() {
  scope.value = 'drawing'
  checkedTypes.value = []
  refresh()
}

watch(scope, () => {
  checkedTypes.value = []
  refresh()
})

function exportBaseName(): string {
  const fileName = AcApDocManager.instance.curDocument?.fileName
  const stem = fileName ? fileName.replace(/\.[^.]+$/, '') : 'drawing'
  return `${stem}-dataextraction`
}

function buildSheet() {
  return {
    name: 'DataExtraction',
    header: activeColumns.value.map(columnLabel),
    rows: flatRows.value.map(record =>
      activeColumns.value.map(column => record[column])
    )
  }
}

function handleExportExcel() {
  if (rows.value.length === 0) return
  const name = `${exportBaseName()}.xlsx`
  mlDownloadBlob(mlBuildXlsx(buildSheet()), name)
  ElMessage({
    message: t('dialog.dataExtractionDlg.exported', { name }),
    type: 'success'
  })
}

function handleExportCsv() {
  if (rows.value.length === 0) return
  const sheet = buildSheet()
  const name = `${exportBaseName()}.csv`
  mlDownloadBlob(mlBuildCsv(sheet.header, sheet.rows), name)
  ElMessage({
    message: t('dialog.dataExtractionDlg.exported', { name }),
    type: 'success'
  })
}
</script>

<style scoped>
.ml-dataextraction-dlg {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.ml-dataextraction-hint {
  margin: 0;
  color: var(--el-text-color-secondary);
}

.ml-dataextraction-options {
  display: flex;
  align-items: center;
  gap: 24px;
}

.ml-dataextraction-field {
  display: flex;
  align-items: flex-start;
  gap: 8px;
}

.ml-dataextraction-label {
  flex: none;
  font-weight: 600;
  line-height: 24px;
}

.ml-dataextraction-checks {
  display: flex;
  flex-wrap: wrap;
  gap: 0 12px;
}

.ml-dataextraction-checks :deep(.el-checkbox) {
  height: 24px;
  margin-right: 0;
}

.ml-dataextraction-preview-toolbar {
  display: flex;
  align-items: center;
  gap: 8px;
}

.ml-dataextraction-summary {
  flex: 1;
  color: var(--el-text-color-secondary);
}

.ml-dataextraction-empty {
  padding: 32px 0;
  text-align: center;
  color: var(--el-text-color-secondary);
}

.ml-dataextraction-limit {
  margin: 0;
  color: var(--el-text-color-secondary);
}
</style>