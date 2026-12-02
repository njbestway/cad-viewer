<template>
  <ml-base-dialog
    :title="t('dialog.filterDlg.title')"
    :width="560"
    v-model="dialogVisible"
    name="FilterDlg"
    @open="handleOpen"
    @ok="handleConfirm"
  >
    <el-form label-position="left" label-width="150px">
      <el-form-item :label="t('dialog.quickSelectDlg.applyTo')">
        <el-select v-model="form.applyTo" style="width: 100%">
          <el-option
            v-for="item in applyToOptions"
            :key="item.value"
            :label="item.label"
            :value="item.value"
          />
        </el-select>
      </el-form-item>

      <el-form-item :label="t('dialog.filterDlg.combine')">
        <el-radio-group v-model="form.combinator">
          <el-radio value="and">{{ t('dialog.filterDlg.and') }}</el-radio>
          <el-radio value="or">{{ t('dialog.filterDlg.or') }}</el-radio>
        </el-radio-group>
      </el-form-item>
    </el-form>

    <div class="ml-filter-conditions">
      <div
        v-for="(condition, index) in form.conditions"
        :key="index"
        class="ml-filter-condition-row"
      >
        <el-select
          v-model="condition.property"
          class="ml-filter-condition-property"
          @change="handlePropertyChange(condition)"
        >
          <el-option
            v-for="item in propertyOptions"
            :key="item.value"
            :label="item.label"
            :value="item.value"
          />
        </el-select>
        <el-select
          v-model="condition.operator"
          class="ml-filter-condition-operator"
        >
          <el-option
            v-for="item in operatorOptionsFor(condition)"
            :key="item.value"
            :label="item.label"
            :value="item.value"
          />
        </el-select>
        <el-input
          v-if="condition.property === 'handle'"
          v-model="condition.value"
          clearable
          class="ml-filter-condition-value"
          :placeholder="t('dialog.quickSelectDlg.handleValuePlaceholder')"
        />
        <el-select
          v-else
          v-model="condition.value"
          filterable
          allow-create
          default-first-option
          class="ml-filter-condition-value"
        >
          <el-option
            v-for="item in valueOptionsFor(condition)"
            :key="item"
            :label="valueLabel(condition, item)"
            :value="item"
          />
        </el-select>
        <el-button
          text
          type="danger"
          :disabled="form.conditions.length <= 1"
          :title="t('dialog.filterDlg.removeCondition')"
          :aria-label="t('dialog.filterDlg.removeCondition')"
          @click="removeCondition(index)"
        >
          <el-icon><Delete /></el-icon>
        </el-button>
      </div>
    </div>

    <el-button
      text
      type="primary"
      class="ml-filter-add-condition"
      @click="addCondition"
    >
      <el-icon><Plus /></el-icon>
      {{ t('dialog.filterDlg.addCondition') }}
    </el-button>

    <el-form label-position="left" label-width="150px">
      <el-form-item :label="t('dialog.quickSelectDlg.howToApply')">
        <el-select v-model="form.selectionMode" style="width: 100%">
          <el-option
            v-for="item in selectionModeOptions"
            :key="item.value"
            :label="item.label"
            :value="item.value"
          />
        </el-select>
      </el-form-item>
    </el-form>

    <div class="ml-filter-result">
      {{
        t('dialog.quickSelectDlg.previewResult', {
          count: matchedCount,
          total: sourceCount
        })
      }}
    </div>
  </ml-base-dialog>
</template>

<script setup lang="ts">
import { Delete, Plus } from '@element-plus/icons-vue'
import { AcDbEntity } from '@mlightcad/data-model'
import {
  ElButton,
  ElForm,
  ElFormItem,
  ElIcon,
  ElInput,
  ElMessage,
  ElOption,
  ElRadio,
  ElRadioGroup,
  ElSelect
} from 'element-plus'
import { computed, reactive, ref } from 'vue'
import { useI18n } from 'vue-i18n'

import {
  applySelectionFilter,
  getFilterMatchedCount,
  getFilterSourceCount,
  getQuickSelectPropertyValues,
  type MlFilterCombinator,
  type MlFilterCondition,
  type MlQuickSelectApplyTo,
  type MlQuickSelectSelectionMode
} from '../../composable'
import { entityName } from '../../locale'
import MlBaseDialog from '../common/MlBaseDialog.vue'

const { t } = useI18n()
const dialogVisible = ref(true)

const newCondition = (): MlFilterCondition => ({
  property: 'layer',
  operator: 'equals',
  value: ''
})

const form = reactive<{
  applyTo: MlQuickSelectApplyTo
  combinator: MlFilterCombinator
  conditions: MlFilterCondition[]
  selectionMode: MlQuickSelectSelectionMode
}>({
  applyTo: 'entireDrawing',
  combinator: 'and',
  conditions: [newCondition()],
  selectionMode: 'set'
})

const applyToOptions = computed(() => [
  {
    value: 'entireDrawing',
    label: t('dialog.quickSelectDlg.applyToEntireDrawing')
  },
  {
    value: 'currentSelection',
    label: t('dialog.quickSelectDlg.applyToCurrentSelection')
  }
])

const propertyOptions = computed(() => [
  { value: 'objectType', label: t('dialog.quickSelectDlg.propObjectType') },
  { value: 'handle', label: t('dialog.quickSelectDlg.propHandle') },
  { value: 'layer', label: t('dialog.quickSelectDlg.propLayer') },
  { value: 'color', label: t('dialog.quickSelectDlg.propColor') },
  { value: 'lineType', label: t('dialog.quickSelectDlg.propLineType') },
  { value: 'lineWeight', label: t('dialog.quickSelectDlg.propLineWeight') }
])

const stringOperators = computed(() => [
  { value: 'equals', label: t('dialog.quickSelectDlg.opEquals') },
  { value: 'notEquals', label: t('dialog.quickSelectDlg.opNotEquals') }
])

const numberOperators = computed(() => [
  { value: 'equals', label: t('dialog.quickSelectDlg.opEquals') },
  { value: 'notEquals', label: t('dialog.quickSelectDlg.opNotEquals') },
  { value: 'greaterThan', label: t('dialog.quickSelectDlg.opGreaterThan') },
  {
    value: 'greaterThanOrEqual',
    label: t('dialog.quickSelectDlg.opGreaterThanOrEqual')
  },
  { value: 'lessThan', label: t('dialog.quickSelectDlg.opLessThan') },
  {
    value: 'lessThanOrEqual',
    label: t('dialog.quickSelectDlg.opLessThanOrEqual')
  }
])

const selectionModeOptions = computed(() => [
  { value: 'set', label: t('dialog.quickSelectDlg.modeSet') },
  { value: 'add', label: t('dialog.quickSelectDlg.modeAdd') },
  { value: 'remove', label: t('dialog.quickSelectDlg.modeRemove') }
])

const operatorOptionsFor = (condition: MlFilterCondition) =>
  condition.property === 'lineWeight'
    ? numberOperators.value
    : stringOperators.value

const valueOptionsFor = (condition: MlFilterCondition) => {
  if (condition.property === 'handle') return []
  return getQuickSelectPropertyValues(form.applyTo, condition.property)
}

const entityTypeName = (type: string) => entityName({ type } as AcDbEntity)

const valueLabel = (condition: MlFilterCondition, value: string) =>
  condition.property === 'objectType' ? entityTypeName(value) : value

/** Keep the operator valid when a row switches numeric/string property. */
const handlePropertyChange = (condition: MlFilterCondition) => {
  const allowed = new Set(
    operatorOptionsFor(condition).map(item => item.value)
  )
  if (!allowed.has(condition.operator)) {
    condition.operator = 'equals'
  }
  condition.value = ''
}

const addCondition = () => {
  form.conditions.push(newCondition())
}

const removeCondition = (index: number) => {
  if (form.conditions.length > 1) form.conditions.splice(index, 1)
}

// The dialog stays mounted between opens (MlDialogManager renders registered
// dialogs with v-for), so refresh the source preview each time it opens.
const previewTick = ref(0)
const sourceCount = computed(() => {
  void previewTick.value
  return getFilterSourceCount(form.applyTo)
})

const matchedCount = computed(() =>
  getFilterMatchedCount({
    applyTo: form.applyTo,
    combinator: form.combinator,
    conditions: form.conditions,
    selectionMode: form.selectionMode
  })
)

const handleConfirm = () => {
  const usable = form.conditions.filter(
    condition => condition.value.trim() !== ''
  )
  if (usable.length === 0) {
    ElMessage({
      message: t('dialog.filterDlg.conditionRequired'),
      grouping: true,
      type: 'warning'
    })
    return
  }
  const result = applySelectionFilter({
    applyTo: form.applyTo,
    combinator: form.combinator,
    conditions: form.conditions,
    selectionMode: form.selectionMode
  })
  ElMessage({
    message: t('dialog.quickSelectDlg.selectionResult', {
      count: result.matchedCount
    }),
    grouping: true,
    type: 'success'
  })
}

/** Reset to one empty layer condition each time the dialog opens. */
const handleOpen = () => {
  previewTick.value++
  form.applyTo = 'entireDrawing'
  form.combinator = 'and'
  form.conditions = [newCondition()]
  form.selectionMode = 'set'
}
</script>

<style scoped>
.ml-filter-conditions {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-bottom: 8px;
}

.ml-filter-condition-row {
  display: flex;
  align-items: center;
  gap: 6px;
}

.ml-filter-condition-property {
  width: 140px;
  flex-shrink: 0;
}

.ml-filter-condition-operator {
  width: 110px;
  flex-shrink: 0;
}

.ml-filter-condition-value {
  flex: 1;
  min-width: 0;
}

.ml-filter-add-condition {
  margin-bottom: 10px;
}

.ml-filter-result {
  margin-top: 6px;
  color: var(--el-text-color-secondary);
}
</style>