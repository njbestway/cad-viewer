<template>
  <ml-base-dialog
    v-model:modelValue="visible"
    :title="t('dialog.matchPropDlg.title')"
    :width="360"
    @open="handleOpen"
    @ok="handleOk"
    @cancel="handleCancel"
  >
    <div class="ml-matchprop-dlg">
      <p class="ml-matchprop-hint">{{ t('dialog.matchPropDlg.hint') }}</p>
      <div class="ml-matchprop-grid">
        <el-checkbox v-model="matchPropSettings.color">
          {{ t('dialog.matchPropDlg.color') }}
        </el-checkbox>
        <el-checkbox v-model="matchPropSettings.layer">
          {{ t('dialog.matchPropDlg.layer') }}
        </el-checkbox>
        <el-checkbox v-model="matchPropSettings.lineType">
          {{ t('dialog.matchPropDlg.lineType') }}
        </el-checkbox>
        <el-checkbox v-model="matchPropSettings.lineWeight">
          {{ t('dialog.matchPropDlg.lineWeight') }}
        </el-checkbox>
        <el-checkbox v-model="matchPropSettings.linetypeScale">
          {{ t('dialog.matchPropDlg.linetypeScale') }}
        </el-checkbox>
        <el-checkbox v-model="matchPropSettings.transparency">
          {{ t('dialog.matchPropDlg.transparency') }}
        </el-checkbox>
        <el-checkbox v-model="matchPropSettings.visibility">
          {{ t('dialog.matchPropDlg.visibility') }}
        </el-checkbox>
      </div>
    </div>
  </ml-base-dialog>
</template>

<script setup lang="ts">
import { ElCheckbox } from 'element-plus'
import { useI18n } from 'vue-i18n'

import {
  matchPropSettings,
  type MlMatchPropSettings,
  saveMatchPropSettings
} from '../../composable/useMatchProp'
import MlBaseDialog from '../common/MlBaseDialog.vue'

const { t } = useI18n()
const visible = defineModel<boolean>('modelValue', { default: false })

/** Snapshot taken on open so Cancel restores the previous grid. */
let snapshot: MlMatchPropSettings | undefined

const handleOpen = () => {
  snapshot = { ...matchPropSettings }
}

const handleOk = () => {
  saveMatchPropSettings()
  snapshot = undefined
}

const handleCancel = () => {
  if (snapshot) Object.assign(matchPropSettings, snapshot)
  snapshot = undefined
}
</script>

<style scoped>
.ml-matchprop-dlg {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.ml-matchprop-hint {
  margin: 0;
  color: var(--el-text-color-secondary);
  font-size: 12px;
}

.ml-matchprop-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 6px 16px;
}

.ml-matchprop-grid :deep(.el-checkbox) {
  height: auto;
}
</style>