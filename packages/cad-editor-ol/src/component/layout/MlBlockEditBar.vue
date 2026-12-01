<template>
  <div v-if="session" class="ml-block-edit-bar">
    <span class="ml-block-edit-bar-title">
      {{ t('main.blockEditBar.title', { name: session.blockName }) }}
    </span>
    <span class="ml-block-edit-bar-hint">
      {{ t('main.blockEditBar.hint') }}
    </span>
    <el-button type="primary" size="small" @click="handleSave">
      {{ t('main.blockEditBar.save') }}
    </el-button>
    <el-button size="small" @click="handleDiscard">
      {{ t('main.blockEditBar.discard') }}
    </el-button>
  </div>
</template>

<script setup lang="ts">
import { ElButton, ElMessage, ElMessageBox } from 'element-plus'
import { useI18n } from 'vue-i18n'

import { useBlockEdit } from '../../composable/useBlockEdit'

const { t } = useI18n()
const { session, saveBlockEdit, discardBlockEdit } = useBlockEdit()

function handleSave() {
  const count = saveBlockEdit()
  ElMessage({
    message: t('main.blockEditBar.saved', { count }),
    type: 'success'
  })
}

async function handleDiscard() {
  try {
    await ElMessageBox.confirm(
      t('main.blockEditBar.discardConfirm'),
      t('main.blockEditBar.discardTitle'),
      {
        confirmButtonText: t('main.blockEditBar.discard'),
        cancelButtonText: t('main.blockEditBar.keepEditing'),
        type: 'warning'
      }
    )
  } catch {
    return
  }
  discardBlockEdit()
  ElMessage({
    message: t('main.blockEditBar.discarded'),
    type: 'info'
  })
}
</script>

<style scoped>
.ml-block-edit-bar {
  position: absolute;
  top: 10px;
  left: 50%;
  transform: translateX(-50%);
  z-index: 20;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 6px 12px;
  border-radius: 6px;
  border: 1px solid var(--el-color-primary-light-5);
  background: var(--el-bg-color-overlay);
  box-shadow: 0 2px 10px rgba(0, 0, 0, 0.25);
  white-space: nowrap;
}

.ml-block-edit-bar-title {
  font-weight: 600;
  color: var(--el-color-primary);
}

.ml-block-edit-bar-hint {
  color: var(--el-text-color-secondary);
}
</style>