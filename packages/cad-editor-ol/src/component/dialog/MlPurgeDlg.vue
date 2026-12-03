<template>
  <ml-base-dialog
    v-model:modelValue="visible"
    :title="t('dialog.purgeDlg.title')"
    :width="480"
    :show-apply="true"
    :apply-disabled="selectedCount === 0"
    @open="handleOpen"
    @apply="handlePurge"
    @ok="handleOk"
  >
    <div class="ml-purge-dlg">
      <div class="ml-purge-toolbar">
        <el-checkbox
          :model-value="allSelected"
          :indeterminate="someSelected"
          :disabled="items.length === 0"
          @change="toggleAll($event === true)"
        >
          {{ t('dialog.purgeDlg.selectAll') }}
        </el-checkbox>
        <span class="ml-purge-summary">
          {{ t('dialog.purgeDlg.summary', { count: items.length }) }}
        </span>
        <el-button text type="primary" @click="refresh">
          {{ t('dialog.purgeDlg.refresh') }}
        </el-button>
      </div>

      <div v-if="items.length === 0" class="ml-purge-empty">
        {{ t('dialog.purgeDlg.empty') }}
      </div>

      <div v-else class="ml-purge-list">
        <section
          v-for="group in groups"
          :key="group.category"
          class="ml-purge-group"
        >
          <header class="ml-purge-group-header">
            <el-checkbox
              :model-value="group.allSelected"
              :indeterminate="group.someSelected"
              @change="toggleGroup(group.category, $event === true)"
            >
              {{ categoryLabel(group.category) }}
            </el-checkbox>
            <span class="ml-purge-group-count">{{ group.items.length }}</span>
          </header>
          <div class="ml-purge-group-items">
            <el-checkbox
              v-for="item in group.items"
              :key="itemKey(item)"
              :model-value="selected.has(itemKey(item))"
              @change="toggleItem(item, $event === true)"
            >
              {{ item.name }}
            </el-checkbox>
          </div>
        </section>
      </div>
    </div>
  </ml-base-dialog>
</template>

<script setup lang="ts">
import { ElButton, ElCheckbox, ElMessage } from 'element-plus'
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'

import {
  collectPurgeableItems,
  type MlPurgeCategory,
  type MlPurgeItem,
  purgeDatabase,
  purgeItems
} from '../../composable/usePurge'
import MlBaseDialog from '../common/MlBaseDialog.vue'

const { t } = useI18n()
const visible = defineModel<boolean>('modelValue', { default: false })

const CATEGORY_ORDER: MlPurgeCategory[] = [
  'blocks',
  'layers',
  'linetypes',
  'textStyles',
  'dimStyles'
]

const items = ref<MlPurgeItem[]>([])
const selected = ref(new Set<string>())

const itemKey = (item: MlPurgeItem) => `${item.category}:${item.name}`

// Static keys keep @intlify/vue-i18n/no-dynamic-keys satisfied.
function categoryLabel(category: MlPurgeCategory): string {
  switch (category) {
    case 'blocks':
      return t('dialog.purgeDlg.categories.blocks')
    case 'layers':
      return t('dialog.purgeDlg.categories.layers')
    case 'linetypes':
      return t('dialog.purgeDlg.categories.linetypes')
    case 'textStyles':
      return t('dialog.purgeDlg.categories.textStyles')
    case 'dimStyles':
      return t('dialog.purgeDlg.categories.dimStyles')
  }
}

const groups = computed(() =>
  CATEGORY_ORDER.map(category => {
    const groupItems = items.value.filter(i => i.category === category)
    const keys = groupItems.map(itemKey)
    const selectedInGroup = keys.filter(k => selected.value.has(k)).length
    return {
      category,
      items: groupItems,
      allSelected: keys.length > 0 && selectedInGroup === keys.length,
      someSelected: selectedInGroup > 0 && selectedInGroup < keys.length
    }
  }).filter(group => group.items.length > 0)
)

const selectedCount = computed(() => selected.value.size)
const allSelected = computed(
  () => items.value.length > 0 && selectedCount.value === items.value.length
)
const someSelected = computed(
  () => selectedCount.value > 0 && !allSelected.value
)

function refresh() {
  const db = purgeDatabase()
  items.value = db ? collectPurgeableItems(db) : []
  const valid = new Set(items.value.map(itemKey))
  selected.value = new Set(
    [...selected.value].filter(key => valid.has(key))
  )
}

function toggleItem(item: MlPurgeItem, checked: boolean) {
  const next = new Set(selected.value)
  if (checked) next.add(itemKey(item))
  else next.delete(itemKey(item))
  selected.value = next
}

function toggleGroup(category: MlPurgeCategory, checked: boolean) {
  const next = new Set(selected.value)
  for (const item of items.value) {
    if (item.category !== category) continue
    if (checked) next.add(itemKey(item))
    else next.delete(itemKey(item))
  }
  selected.value = next
}

function toggleAll(checked: boolean) {
  selected.value = checked
    ? new Set(items.value.map(itemKey))
    : new Set()
}

/** Runs the purge, keeps the dialog open and rescans for nested leftovers. */
function handlePurge() {
  const db = purgeDatabase()
  if (!db) return
  const chosen = items.value.filter(item => selected.value.has(itemKey(item)))
  const count = purgeItems(db, chosen)
  ElMessage({
    message: t('dialog.purgeDlg.purged', { count }),
    type: count > 0 ? 'success' : 'warning'
  })
  refresh()
}

const handleOpen = () => {
  selected.value = new Set()
  refresh()
}

const handleOk = () => {
  if (selectedCount.value > 0) handlePurge()
}
</script>

<style scoped>
.ml-purge-dlg {
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-height: 200px;
}

.ml-purge-toolbar {
  display: flex;
  align-items: center;
  gap: 12px;
}

.ml-purge-summary {
  flex: 1;
  color: var(--el-text-color-secondary);
}

.ml-purge-empty {
  padding: 32px 0;
  text-align: center;
  color: var(--el-text-color-secondary);
}

.ml-purge-list {
  max-height: 320px;
  overflow-y: auto;
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 4px;
  padding: 4px 8px;
}

.ml-purge-group + .ml-purge-group {
  border-top: 1px solid var(--el-border-color-lighter);
  margin-top: 4px;
  padding-top: 4px;
}

.ml-purge-group-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-weight: 600;
}

.ml-purge-group-count {
  color: var(--el-text-color-secondary);
  font-weight: 400;
}

.ml-purge-group-items {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 2px 16px;
  padding: 2px 0 4px 20px;
}

.ml-purge-group-items :deep(.el-checkbox) {
  height: auto;
  margin-right: 0;
}

.ml-purge-group-items :deep(.el-checkbox__label) {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
</style>