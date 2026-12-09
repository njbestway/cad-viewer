<template>
  <div v-if="visible" class="ml-progress">
    <el-progress
      :text-inside="true"
      :stroke-width="20"
      :percentage="percentage"
      :format="format"
    />
  </div>
  <div v-else-if="textLoading" class="ml-progress-text">
    {{ t('main.message.loadingText') }}
  </div>
</template>

<script lang="ts" setup>
import {
  AcApDocManager,
  eventBus,
  isOpenFileProgressComplete
} from '@mlightcad/cad-simple-viewer'
import { AcDbProgressdEventArgs } from '@mlightcad/data-model'
import { ElProgress } from 'element-plus'
import { onMounted, onUnmounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'

const { t } = useI18n()

const percentage = ref(0)
const visible = ref(false)
/** Matches {@link AcApOpenFileProgressController}: trailing vs leading FETCH_FILE. */
const conversionEnded = ref(false)
/** Text still streaming in after the open overlay hid (`textLoading: 'background'`). */
const textLoading = ref(false)
/** Open id for the in-flight `open-text-loading` report; ignores stale clears. */
const textLoadingOperationId = ref(0)

const resetProgress = () => {
  percentage.value = 0
  visible.value = false
  conversionEnded.value = false
  textLoading.value = false
  textLoadingOperationId.value = 0
}

const updateTextLoading = (data: {
  loading: boolean
  operationId: number
}) => {
  if (data.loading) {
    textLoadingOperationId.value = data.operationId
    textLoading.value = true
    return
  }
  if (data.operationId === textLoadingOperationId.value) {
    textLoading.value = false
  }
}

const updateProgress = (data: AcDbProgressdEventArgs) => {
  if (
    data.stage === 'CONVERSION' &&
    data.subStage === 'END' &&
    data.subStageStatus === 'END'
  ) {
    conversionEnded.value = true
  }
  percentage.value = data.percentage
  visible.value = !isOpenFileProgressComplete(data, conversionEnded.value)
}

const format = (percentage: number) => {
  return `${percentage.toFixed(0)}%`
}

onMounted(() => {
  eventBus.on('open-file-progress', updateProgress)
  eventBus.on('open-text-loading', updateTextLoading)
  eventBus.on('failed-to-open-file', resetProgress)
  AcApDocManager.instance.events.documentToBeOpened.addEventListener(
    resetProgress
  )
})

onUnmounted(() => {
  eventBus.off('open-file-progress', updateProgress)
  eventBus.off('open-text-loading', updateTextLoading)
  eventBus.off('failed-to-open-file', resetProgress)
  AcApDocManager.instance.events.documentToBeOpened.removeEventListener(
    resetProgress
  )
})
</script>

<style scoped>
.ml-progress {
  width: 100px;
}

.ml-progress-text {
  font-size: 12px;
  white-space: nowrap;
  opacity: 0.8;
}
</style>
