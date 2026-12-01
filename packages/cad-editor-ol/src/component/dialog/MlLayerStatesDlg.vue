<template>
  <ml-base-dialog
    v-model:modelValue="visible"
    :title="t('dialog.layerStatesDlg.title')"
    :width="520"
    @open="handleOpen"
  >
    <div class="ml-layerstates-dlg">
      <div class="ml-layerstates-save">
        <el-input
          v-model="newName"
          :placeholder="t('dialog.layerStatesDlg.namePlaceholder')"
          clearable
          @keyup.enter="handleSave"
        />
        <el-button type="primary" :disabled="!canSave" @click="handleSave">
          {{ t('dialog.layerStatesDlg.save') }}
        </el-button>
      </div>

      <div v-if="entries.length === 0" class="ml-layerstates-empty">
        {{ t('dialog.layerStatesDlg.empty') }}
      </div>

      <div v-else class="ml-layerstates-list">
        <div
          v-for="entry in entries"
          :key="entry.name"
          class="ml-layerstates-row"
        >
          <div class="ml-layerstates-info">
            <span class="ml-layerstates-name">{{ entry.name }}</span>
            <span class="ml-layerstates-meta">
              {{ formatDate(entry.createdAt) }} ·
              {{
                t('dialog.layerStatesDlg.layerCount', {
                  count: entry.snapshot.layers.length
                })
              }}
            </span>
          </div>
          <div class="ml-layerstates-actions">
            <el-button text type="primary" @click="handleRestore(entry)">
              {{ t('dialog.layerStatesDlg.restore') }}
            </el-button>
            <el-button text type="danger" @click="handleDelete(entry)">
              {{ t('dialog.layerStatesDlg.delete') }}
            </el-button>
          </div>
        </div>
      </div>
    </div>
  </ml-base-dialog>
</template>

<script setup lang="ts">
import {
  AcApDocManager,
  AcEdOpenMode
} from '@mlightcad/cad-simple-viewer'
import { ElButton, ElInput, ElMessage } from 'element-plus'
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'

import {
  captureLayerStateSnapshot,
  deleteLayerState,
  layerStateDatabase,
  layerStateFileName,
  loadLayerStates,
  type MlLayerStateEntry,
  restoreLayerStateSnapshot,
  saveLayerState} from '../../composable/useLayerStates'
import MlBaseDialog from '../common/MlBaseDialog.vue'

const { t } = useI18n()
const visible = defineModel<boolean>('modelValue', { default: false })

const entries = ref<MlLayerStateEntry[]>([])
const newName = ref('')

const canSave = computed(() => newName.value.trim().length > 0)

function refresh() {
  entries.value = loadLayerStates(layerStateFileName())
}

function formatDate(timestamp: number): string {
  return new Date(timestamp).toLocaleString()
}

function handleSave() {
  const name = newName.value.trim()
  const db = layerStateDatabase()
  if (!name || !db) return
  saveLayerState(layerStateFileName(), name, captureLayerStateSnapshot(db))
  newName.value = ''
  refresh()
  ElMessage({
    message: t('dialog.layerStatesDlg.saved', { name }),
    type: 'success'
  })
}

function handleRestore(entry: MlLayerStateEntry) {
  const doc = AcApDocManager.instance?.curDocument
  const db = layerStateDatabase()
  if (!doc || !db) return
  if (doc.openMode < AcEdOpenMode.Write) {
    ElMessage({
      message: t('dialog.layerStatesDlg.writeRequired'),
      type: 'warning'
    })
    return
  }
  const ok = restoreLayerStateSnapshot(db, entry.snapshot)
  ElMessage({
    message: ok
      ? t('dialog.layerStatesDlg.restored', { name: entry.name })
      : t('dialog.layerStatesDlg.restoreFailed'),
    type: ok ? 'success' : 'warning'
  })
}

function handleDelete(entry: MlLayerStateEntry) {
  deleteLayerState(layerStateFileName(), entry.name)
  refresh()
}

const handleOpen = () => {
  newName.value = ''
  refresh()
}
</script>

<style scoped>
.ml-layerstates-dlg {
  display: flex;
  flex-direction: column;
  gap: 10px;
  min-height: 180px;
}

.ml-layerstates-save {
  display: flex;
  gap: 8px;
}

.ml-layerstates-empty {
  padding: 32px 0;
  text-align: center;
  color: var(--el-text-color-secondary);
}

.ml-layerstates-list {
  max-height: 300px;
  overflow-y: auto;
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 4px;
}

.ml-layerstates-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 6px 10px;
}

.ml-layerstates-row + .ml-layerstates-row {
  border-top: 1px solid var(--el-border-color-lighter);
}

.ml-layerstates-info {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.ml-layerstates-name {
  font-weight: 600;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.ml-layerstates-meta {
  color: var(--el-text-color-secondary);
  font-size: 11px;
}

.ml-layerstates-actions {
  display: flex;
  flex-shrink: 0;
}
</style>