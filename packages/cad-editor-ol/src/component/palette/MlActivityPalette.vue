<template>
  <div class="ml-activity-palette" data-testid="activity-palette">
    <div class="ml-activity-toolbar">
      <el-switch
        :model-value="activity.recording.value"
        size="small"
        data-testid="activity-recording"
        @change="(val: boolean) => activity.setRecording(val)"
      />
      <span class="ml-activity-recording-label">
        {{ t('main.toolPalette.activity.recording') }}
      </span>
      <span class="ml-activity-count">
        {{
          t('main.toolPalette.activity.count', {
            count: activity.events.value.length
          })
        }}
      </span>
      <el-button
        size="small"
        text
        type="danger"
        data-testid="activity-clear"
        :disabled="activity.events.value.length === 0"
        @click="activity.clear()"
      >
        {{ t('main.toolPalette.activity.clear') }}
      </el-button>
    </div>

    <div
      v-if="activity.events.value.length === 0"
      class="ml-activity-empty"
      data-testid="activity-empty"
    >
      {{ t('main.toolPalette.activity.empty') }}
    </div>

    <ul v-else class="ml-activity-list" data-testid="activity-list">
      <li
        v-for="event in activity.events.value"
        :key="event.id"
        class="ml-activity-row"
        data-testid="activity-row"
      >
        <span class="ml-activity-time">{{ formatTime(event.time) }}</span>
        <span
          class="ml-activity-dot"
          :class="`is-${event.kind}`"
          aria-hidden="true"
        />
        <span class="ml-activity-kind">{{ kindLabel(event.kind) }}</span>
        <span class="ml-activity-label" :title="event.label">
          {{ event.label }}
        </span>
        <span v-if="event.count > 1" class="ml-activity-badge">
          ×{{ event.count }}
        </span>
      </li>
    </ul>
  </div>
</template>

<script setup lang="ts">
import { AcApDocManager } from '@mlightcad/cad-simple-viewer'
import { ElButton, ElSwitch } from 'element-plus'
import { useI18n } from 'vue-i18n'

import {
  type MlActivityKind,
  useActivity} from '../../composable/useActivity'

const { t } = useI18n()
const activity = useActivity(AcApDocManager.instance)

const formatTime = (time: number) =>
  new Date(time).toLocaleTimeString(undefined, {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit'
  })

/** Localized kind label (static keys: the i18n lint forbids dynamic ones). */
const kindLabel = (kind: MlActivityKind) => {
  switch (kind) {
    case 'entityAdded':
      return t('main.toolPalette.activity.kind.entityAdded')
    case 'entityModified':
      return t('main.toolPalette.activity.kind.entityModified')
    case 'entityErased':
      return t('main.toolPalette.activity.kind.entityErased')
    case 'layerAdded':
      return t('main.toolPalette.activity.kind.layerAdded')
    case 'layerModified':
      return t('main.toolPalette.activity.kind.layerModified')
    case 'layerErased':
      return t('main.toolPalette.activity.kind.layerErased')
    default:
      return t('main.toolPalette.activity.kind.command')
  }
}
</script>

<style scoped>
.ml-activity-palette {
  font-size: 13px;
  display: flex;
  flex-direction: column;
  width: 100%;
  height: 100%;
  min-height: 0;
  gap: 8px;
  padding: 8px;
  box-sizing: border-box;
}

.ml-activity-toolbar {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
}

.ml-activity-recording-label {
  color: var(--el-text-color-secondary);
}

.ml-activity-count {
  flex: 1;
  color: var(--el-text-color-secondary);
  font-size: 11px;
}

.ml-activity-empty {
  padding: 32px 0;
  text-align: center;
  color: var(--el-text-color-secondary);
}

.ml-activity-list {
  flex: 1;
  min-height: 0;
  margin: 0;
  padding: 0;
  list-style: none;
  overflow: auto;
}

.ml-activity-row {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 5px 8px;
  border-bottom: 1px solid var(--el-border-color-lighter);
}

.ml-activity-row:hover {
  background: var(--el-fill-color-light);
}

.ml-activity-time {
  flex-shrink: 0;
  color: var(--el-text-color-secondary);
  font-size: 11px;
  font-variant-numeric: tabular-nums;
}

.ml-activity-dot {
  flex-shrink: 0;
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--el-color-info);
}

.ml-activity-dot.is-command {
  background: var(--el-color-primary);
}

.ml-activity-dot.is-entityAdded {
  background: var(--el-color-success);
}

.ml-activity-dot.is-entityModified {
  background: var(--el-color-warning);
}

.ml-activity-dot.is-entityErased,
.ml-activity-dot.is-layerErased {
  background: var(--el-color-danger);
}

.ml-activity-dot.is-layerAdded,
.ml-activity-dot.is-layerModified {
  background: var(--el-color-info);
}

.ml-activity-kind {
  flex-shrink: 0;
  color: var(--el-text-color-secondary);
  font-size: 11px;
}

.ml-activity-label {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.ml-activity-badge {
  flex-shrink: 0;
  padding: 0 6px;
  border-radius: 8px;
  background: var(--el-fill-color);
  color: var(--el-text-color-secondary);
  font-size: 11px;
}
</style>