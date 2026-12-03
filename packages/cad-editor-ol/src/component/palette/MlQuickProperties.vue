<template>
  <el-config-provider :size="'small'">
    <ml-tool-palette
      class="ml-quick-properties"
      :style="panelStyle"
      v-model="store.dialogs.quickProperties"
      :title="t('main.toolPalette.quickProperties.title')"
      :left-offset="offsets.left"
      :right-offset="offsets.right"
      :top-offset="offsets.top"
      :bottom-offset="offsets.bottom"
    >
      <div class="ml-quick-properties-body">
        <ml-entity-properties
          v-if="entityCount > 0"
          :entity-count="entityCount"
          :entity-labels="entityLabels"
          :common-properties="commonProperties"
          :get-entity-properties="buildEntityProperties"
          :any-locked="anyEntityLocked"
          :is-entity-locked="isEntityLocked"
          :database="propertyDatabase"
          :layer-options="layerOptions"
          :editable="propertiesEditable"
          @update-property="handleUpdateProperty"
        />
        <div v-else class="ml-quick-properties-empty">
          {{ t('main.toolPalette.quickProperties.noSelection') }}
        </div>
      </div>
    </ml-tool-palette>
  </el-config-provider>
</template>

<script setup lang="ts">
import { MlToolPalette } from '@mlightcad/ui-components'
import { ElConfigProvider } from 'element-plus'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'

import { store } from '../../app'
import { useEntityPropertiesPanel, useViewerRect } from '../../composable'
import MlEntityProperties from './MlEntityProperties.vue'

/**
 * QUICKPROPERTIES floating panel: a compact, always-on-top property view of
 * the current selection, sharing the exact data pipeline (and editors) of
 * the Properties palette tab. Toggled by the QUICKPROPERTIES command.
 */
const { t } = useI18n()
const containerRect = useViewerRect()

const PANEL_WIDTH = 320
const PANEL_HEIGHT = 420
const EDGE_GAP = 2

const offsets = computed(() => {
  const { top, left, width, height } = containerRect.value
  return {
    top,
    left,
    right: Math.max(0, window.innerWidth - (left + width)),
    bottom: Math.max(0, window.innerHeight - (top + height))
  }
})

// Float near the top-right corner of the viewer, clamped to its bounds.
const panelStyle = computed(() => {
  const { top, left, width, height } = containerRect.value
  const safeWidth = width > 0 ? width : PANEL_WIDTH
  const safeHeight = height > 0 ? height : PANEL_HEIGHT
  const panelWidth = Math.min(PANEL_WIDTH, safeWidth)
  const panelHeight = Math.min(PANEL_HEIGHT, safeHeight)
  return {
    left: `${left + Math.max(0, safeWidth - panelWidth - EDGE_GAP)}px`,
    top: `${top + EDGE_GAP}px`,
    width: `${panelWidth}px`,
    height: `${panelHeight}px`,
    'max-width': `${safeWidth}px`,
    'max-height': `${safeHeight}px`
  }
})

const {
  entityCount,
  entityLabels,
  commonProperties,
  anyEntityLocked,
  buildEntityProperties,
  isEntityLocked,
  propertyDatabase,
  layerOptions,
  propertiesEditable,
  handleUpdateProperty
} = useEntityPropertiesPanel({
  // This panel stays mounted while closed; without the gate every selection
  // change would build one property graph per selected entity in the background.
  enabled: computed(() => store.dialogs.quickProperties)
})
</script>

<style scoped>
.ml-quick-properties {
  z-index: 7;
}

.ml-quick-properties-body {
  overflow: auto;
  width: 100%;
  height: 100%;
  min-height: 0;
  min-width: 0;
  display: flex;
  flex-direction: column;
}

.ml-quick-properties-empty {
  padding: 1rem;
  text-align: center;
  color: var(--el-text-color-secondary);
}
</style>