<template>
  <div class="options-page">
    <header class="options-header">
      <h1>{{ t('example.fileUpload.navOptions') }}</h1>
      <p>{{ t('example.fileUpload.optionsLead') }}</p>
    </header>

    <div class="options-grid">
      <section class="option-card">
        <h2>{{ t('example.fileUpload.openOptions') }}</h2>
        <div class="option-fields">
          <PillChoices
            :label="t('example.fileUpload.initialView')"
            :model-value="preferences.openView"
            :options="openViewModes"
            @update:model-value="setOpenView"
          />
          <PillChoices
            :label="t('example.fileUpload.accessMode')"
            :model-value="preferences.mode"
            :options="accessModes"
            @update:model-value="setMode"
          />
        </div>
      </section>

      <section class="option-card">
        <h2>{{ t('example.fileUpload.groupDisplay') }}</h2>
        <div class="option-fields">
          <PillChoices
            :label="t('example.fileUpload.colorTheme')"
            :model-value="preferences.theme"
            :options="themeModes"
            @update:model-value="setTheme"
          />
          <PillChoices
            :label="t('example.fileUpload.paperSpaceBackground')"
            :model-value="preferences.paperSpaceBackground"
            :options="paperModes"
            @update:model-value="setPaper"
          />
          <PillChoices
            :label="t('example.fileUpload.curveQuality')"
            :model-value="preferences.circleSides"
            :options="curveQualityOptions"
            @update:model-value="setCircleSides"
          />
          <PillChoices
            :label="t('example.fileUpload.navigationQuality')"
            :model-value="features.navigationQuality"
            :options="navigationQualityOptions"
            @update:model-value="setNavigation"
          />
          <PillChoices
            :label="t('example.fileUpload.nonPlottableLayers')"
            :model-value="preferences.drawNoPlotLayers"
            :options="nonPlottableModes"
            @update:model-value="setDrawNoPlot"
          />
          <div class="switch-row">
            <div class="switch-copy">
              <span id="landing-rollover-label">{{
                t('example.fileUpload.showEntityInfo')
              }}</span>
              <p class="option-hint">
                {{ t('example.fileUpload.showEntityInfoHint') }}
              </p>
            </div>
            <button
              type="button"
              class="switch"
              role="switch"
              :aria-checked="features.isShowEntityInfo"
              aria-labelledby="landing-rollover-label"
              @click="toggleEntityInfo"
            >
              <span class="switch-knob"></span>
            </button>
          </div>
        </div>
      </section>

      <section class="option-card">
        <h2>{{ t('example.fileUpload.groupPerformance') }}</h2>
        <div class="option-fields">
          <PillChoices
            :label="t('example.fileUpload.textRendering')"
            :model-value="preferences.useMainThreadDraw"
            :options="textRenderingModes"
            @update:model-value="setMainThread"
          />
          <PillChoices
            :label="t('example.fileUpload.progressiveRendering')"
            :model-value="preferences.progressiveRendering"
            :options="progressiveModes"
            @update:model-value="setProgressive"
          />
        </div>
      </section>

      <section class="option-card">
        <h2>{{ t('example.fileUpload.export') }}</h2>
        <div class="option-fields">
          <PillChoices
            :label="t('example.fileUpload.export')"
            :model-value="preferences.disableExport"
            :options="exportModes"
            @update:model-value="setDisableExport"
          />
        </div>
      </section>

      <section class="option-card option-card--wide">
        <h2>{{ t('example.fileUpload.groupInterface') }}</h2>
        <div class="switch-grid">
          <div
            v-for="item in interfaceToggles"
            :key="item.key"
            class="switch-row"
          >
            <div class="switch-copy">
              <span :id="`landing-flag-${item.key}`">{{ item.label }}</span>
              <p v-if="item.hint" class="option-hint">{{ item.hint }}</p>
            </div>
            <button
              type="button"
              class="switch"
              role="switch"
              :aria-checked="features[item.key]"
              :aria-labelledby="`landing-flag-${item.key}`"
              @click="toggleFlag(item.key)"
            >
              <span class="switch-knob"></span>
            </button>
          </div>
        </div>
        <p class="option-hint option-hint--block">
          {{ t('example.fileUpload.simulatedMouseHint') }}
        </p>
        <PillChoices
          :label="t('example.fileUpload.simulatedMouse')"
          :model-value="features.useSimulatedMouseOnTouch"
          :options="simulatedMouseOptions"
          @update:model-value="setSimulatedMouse"
        />
      </section>

      <section class="option-card option-card--wide">
        <h2>{{ t('example.fileUpload.groupOsnap') }}</h2>
        <p class="option-hint">{{ t('example.fileUpload.osnapHint') }}</p>
        <div
          class="osnap-grid"
          role="group"
          :aria-label="t('example.fileUpload.groupOsnap')"
        >
          <button
            v-for="item in osnapItems"
            :key="item.mode"
            type="button"
            class="osnap-chip"
            role="checkbox"
            :aria-checked="osnapEnabled(item.mode)"
            :class="{ 'is-active': osnapEnabled(item.mode) }"
            @click="toggleOsnap(item.mode)"
          >
            {{ item.label }}
          </button>
        </div>
      </section>

      <section class="option-card option-card--wide">
        <h2>{{ t('example.fileUpload.groupMouse') }}</h2>
        <div ref="mouseHost" class="mouse-host"></div>
      </section>
    </div>
  </div>
</template>

<script setup lang="ts">
import { useLocale, useSettings } from '@mlightcad/cad-editor'
import {
  AcApOpenViewMode,
  AcApSettingManager,
  AcEdOpenMode,
  AcUiMouseBindingsPanel
} from '@mlightcad/cad-simple-viewer'
import {
  ACDB_DRAW_CIRCLE_SIDES_DRAFT,
  ACDB_DRAW_CIRCLE_SIDES_HIGH,
  ACDB_DRAW_CIRCLE_SIDES_STANDARD,
  acdbMaskToOsnapModes,
  AcDbOsnapMode,
  acdbOsnapModesToMask,
  ACGI_MODEL_SPACE_BACKGROUND,
  ACGI_PAPER_SPACE_BACKGROUND
} from '@mlightcad/data-model'
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'

import type { OpenPreferences } from '../landing/openOptions'
import PillChoices from './PillChoices.vue'

type FlagKey =
  | 'isShowCommandLine'
  | 'isShowCoordinate'
  | 'isShowLanguageSelector'
  | 'isShowRibbon'
  | 'isShowToolbar'
  | 'isShowShortCutToolbar'
  | 'isShowViewCubeCompass'
  | 'isShowStats'

const preferences = defineModel<OpenPreferences>({ required: true })

const { t } = useI18n({ useScope: 'global' })
const { currentLocale } = useLocale()
const features = useSettings()

const mouseHost = ref<HTMLElement | null>(null)
let mousePanel: AcUiMouseBindingsPanel | null = null

function patch(partial: Partial<OpenPreferences>) {
  preferences.value = { ...preferences.value, ...partial }
}

function setOpenView(value: string | number | boolean) {
  if (
    value === 'auto' ||
    value === AcApOpenViewMode.Extents ||
    value === AcApOpenViewMode.Saved
  ) {
    patch({ openView: value })
  }
}

function setMode(value: string | number | boolean) {
  if (
    value === AcEdOpenMode.Read ||
    value === AcEdOpenMode.Review ||
    value === AcEdOpenMode.Write
  ) {
    patch({ mode: value })
  }
}

function setTheme(value: string | number | boolean) {
  if (value === 'dark' || value === 'light') patch({ theme: value })
}

function setPaper(value: string | number | boolean) {
  if (
    value === ACGI_PAPER_SPACE_BACKGROUND ||
    value === ACGI_MODEL_SPACE_BACKGROUND
  ) {
    patch({ paperSpaceBackground: value })
  }
}

function setCircleSides(value: string | number | boolean) {
  if (
    value === ACDB_DRAW_CIRCLE_SIDES_DRAFT ||
    value === ACDB_DRAW_CIRCLE_SIDES_STANDARD ||
    value === ACDB_DRAW_CIRCLE_SIDES_HIGH
  ) {
    patch({ circleSides: value })
  }
}

function setNavigation(value: string | number | boolean) {
  if (value === 'performance' || value === 'balanced' || value === 'quality') {
    AcApSettingManager.instance.set('navigationQuality', value)
  }
}

function setDrawNoPlot(value: string | number | boolean) {
  if (typeof value === 'boolean') patch({ drawNoPlotLayers: value })
}

function setMainThread(value: string | number | boolean) {
  if (typeof value === 'boolean') patch({ useMainThreadDraw: value })
}

function setProgressive(value: string | number | boolean) {
  if (typeof value === 'boolean') patch({ progressiveRendering: value })
}

function setDisableExport(value: string | number | boolean) {
  if (typeof value === 'boolean') patch({ disableExport: value })
}

function setSimulatedMouse(value: string | number | boolean) {
  if (typeof value === 'boolean') {
    AcApSettingManager.instance.set('useSimulatedMouseOnTouch', value)
  }
}

function toggleEntityInfo() {
  AcApSettingManager.instance.toggle('isShowEntityInfo')
}

function toggleFlag(key: FlagKey) {
  AcApSettingManager.instance.toggle(key)
}

function osnapEnabled(mode: AcDbOsnapMode) {
  return acdbMaskToOsnapModes(features.osnapModes).includes(mode)
}

function toggleOsnap(mode: AcDbOsnapMode) {
  const current = new Set(acdbMaskToOsnapModes(features.osnapModes))
  if (current.has(mode)) current.delete(mode)
  else current.add(mode)
  AcApSettingManager.instance.set(
    'osnapModes',
    acdbOsnapModesToMask([...current])
  )
}

function persistMouseBindings() {
  if (!mousePanel) return
  const conflict = mousePanel.findConflict()
  if (conflict) {
    mousePanel.showConflict(conflict)
    return
  }
  try {
    AcApSettingManager.instance.set('mouseBindings', mousePanel.value)
    mousePanel.clearError()
  } catch (error) {
    mousePanel.showError(error instanceof Error ? error.message : String(error))
  }
}

function mountMouseBindings() {
  const host = mouseHost.value
  if (!host) return
  host.replaceChildren()
  mousePanel = new AcUiMouseBindingsPanel({
    value: AcApSettingManager.instance.get('mouseBindings'),
    showReset: true,
    layout: 'split'
  })
  mousePanel.root.addEventListener('change', persistMouseBindings)
  mousePanel.root.addEventListener('click', event => {
    const target = event.target
    if (target instanceof Element && target.closest('button')) {
      setTimeout(persistMouseBindings, 0)
    }
  })
  host.append(mousePanel.root)
}

const openViewModes = computed(() => [
  {
    value: 'auto' as const,
    label: t('example.fileUpload.auto'),
    description: t('example.fileUpload.autoHint')
  },
  {
    value: AcApOpenViewMode.Extents,
    label: t('example.fileUpload.extents'),
    description: t('example.fileUpload.extentsHint')
  },
  {
    value: AcApOpenViewMode.Saved,
    label: t('example.fileUpload.saved'),
    description: t('example.fileUpload.savedHint')
  }
])

const accessModes = computed(() => [
  {
    value: AcEdOpenMode.Read,
    label: t('example.fileUpload.read'),
    description: t('example.fileUpload.readHint')
  },
  {
    value: AcEdOpenMode.Review,
    label: t('example.fileUpload.review'),
    description: t('example.fileUpload.reviewHint')
  },
  {
    value: AcEdOpenMode.Write,
    label: t('example.fileUpload.write'),
    description: t('example.fileUpload.writeHint')
  }
])

const themeModes = computed(() => [
  {
    value: 'dark' as const,
    label: t('example.fileUpload.themeDark'),
    description: t('example.fileUpload.themeDarkHint')
  },
  {
    value: 'light' as const,
    label: t('example.fileUpload.themeLight'),
    description: t('example.fileUpload.themeLightHint')
  }
])

const paperModes = computed(() => [
  {
    value: ACGI_PAPER_SPACE_BACKGROUND,
    label: t('example.fileUpload.paperSpaceWhite'),
    description: t('example.fileUpload.paperSpaceWhiteHint')
  },
  {
    value: ACGI_MODEL_SPACE_BACKGROUND,
    label: t('example.fileUpload.paperSpaceBlack'),
    description: t('example.fileUpload.paperSpaceBlackHint')
  }
])

const curveQualityOptions = computed(() => [
  {
    value: ACDB_DRAW_CIRCLE_SIDES_DRAFT,
    label: t('example.fileUpload.curveDraft'),
    description: t('example.fileUpload.curveDraftHint')
  },
  {
    value: ACDB_DRAW_CIRCLE_SIDES_STANDARD,
    label: t('example.fileUpload.curveStandard'),
    description: t('example.fileUpload.curveStandardHint')
  },
  {
    value: ACDB_DRAW_CIRCLE_SIDES_HIGH,
    label: t('example.fileUpload.curveHigh'),
    description: t('example.fileUpload.curveHighHint')
  }
])

const navigationQualityOptions = computed(() => [
  {
    value: 'performance' as const,
    label: t('example.fileUpload.navigationPerformance'),
    description: t('example.fileUpload.navigationPerformanceHint')
  },
  {
    value: 'balanced' as const,
    label: t('example.fileUpload.navigationBalanced'),
    description: t('example.fileUpload.navigationBalancedHint')
  },
  {
    value: 'quality' as const,
    label: t('example.fileUpload.navigationFullDetail'),
    description: t('example.fileUpload.navigationFullDetailHint')
  }
])

const nonPlottableModes = computed(() => [
  {
    value: false,
    label: t('example.fileUpload.hide'),
    description: t('example.fileUpload.hideHint')
  },
  {
    value: true,
    label: t('example.fileUpload.show'),
    description: t('example.fileUpload.showHint')
  }
])

const textRenderingModes = computed(() => [
  {
    value: false,
    label: t('example.fileUpload.worker'),
    description: t('example.fileUpload.workerHint')
  },
  {
    value: true,
    label: t('example.fileUpload.mainThread'),
    description: t('example.fileUpload.mainThreadHint')
  }
])

const progressiveModes = computed(() => [
  {
    value: true,
    label: t('example.fileUpload.on'),
    description: t('example.fileUpload.progressiveOnHint')
  },
  {
    value: false,
    label: t('example.fileUpload.off'),
    description: t('example.fileUpload.progressiveOffHint')
  }
])

const exportModes = computed(() => [
  {
    value: false,
    label: t('example.fileUpload.exportEnable'),
    description: t('example.fileUpload.exportEnableHint')
  },
  {
    value: true,
    label: t('example.fileUpload.exportDisable'),
    description: t('example.fileUpload.exportDisableHint')
  }
])

const simulatedMouseOptions = computed(() => [
  {
    value: true,
    label: t('example.fileUpload.simulatedMouseOn'),
    description: t('example.fileUpload.simulatedMouseHint')
  },
  {
    value: false,
    label: t('example.fileUpload.simulatedMouseOff'),
    description: t('example.fileUpload.simulatedMouseHint')
  }
])

const interfaceToggles = computed(() => [
  {
    key: 'isShowCommandLine' as const,
    label: t('example.fileUpload.showCommandLine'),
    hint: ''
  },
  {
    key: 'isShowCoordinate' as const,
    label: t('example.fileUpload.showCoordinate'),
    hint: ''
  },
  {
    key: 'isShowLanguageSelector' as const,
    label: t('example.fileUpload.showLanguageSelector'),
    hint: ''
  },
  {
    key: 'isShowRibbon' as const,
    label: t('example.fileUpload.showRibbon'),
    hint: ''
  },
  {
    key: 'isShowToolbar' as const,
    label: t('example.fileUpload.showToolbar'),
    hint: ''
  },
  {
    key: 'isShowShortCutToolbar' as const,
    label: t('example.fileUpload.showShortcutToolbar'),
    hint: t('example.fileUpload.showShortcutToolbarHint')
  },
  {
    key: 'isShowViewCubeCompass' as const,
    label: t('example.fileUpload.showViewCubeCompass'),
    hint: t('example.fileUpload.showViewCubeCompassHint')
  },
  {
    key: 'isShowStats' as const,
    label: t('example.fileUpload.showStats'),
    hint: ''
  }
])

const osnapItems = computed(() => [
  {
    mode: AcDbOsnapMode.EndPoint,
    label: t('main.statusBar.osnap.endpoint')
  },
  {
    mode: AcDbOsnapMode.MidPoint,
    label: t('main.statusBar.osnap.midpoint')
  },
  {
    mode: AcDbOsnapMode.Center,
    label: t('main.statusBar.osnap.center')
  },
  {
    mode: AcDbOsnapMode.Node,
    label: t('main.statusBar.osnap.node')
  },
  {
    mode: AcDbOsnapMode.Quadrant,
    label: t('main.statusBar.osnap.quadrant')
  },
  {
    mode: AcDbOsnapMode.Intersection,
    label: t('main.statusBar.osnap.intersection')
  },
  {
    mode: AcDbOsnapMode.Insertion,
    label: t('main.statusBar.osnap.insertion')
  },
  {
    mode: AcDbOsnapMode.Perpendicular,
    label: t('example.fileUpload.osnapPerpendicular')
  },
  {
    mode: AcDbOsnapMode.Tangent,
    label: t('example.fileUpload.osnapTangent')
  },
  {
    mode: AcDbOsnapMode.Nearest,
    label: t('main.statusBar.osnap.nearest')
  },
  {
    mode: AcDbOsnapMode.Centroid,
    label: t('example.fileUpload.osnapCentroid')
  }
])

watch(currentLocale, () => {
  mountMouseBindings()
})

onMounted(() => {
  mountMouseBindings()
})

onUnmounted(() => {
  mousePanel = null
  mouseHost.value?.replaceChildren()
})
</script>

<style scoped>
.options-page {
  display: flex;
  flex-direction: column;
  gap: 16px;
  width: 100%;
  max-width: 1080px;
  margin: 0 auto;
  padding: 4px 28px 28px;
  box-sizing: border-box;
}

.options-header h1 {
  margin: 0;
  font-size: clamp(1.4rem, 2vw, 1.8rem);
  font-weight: 700;
  letter-spacing: -0.03em;
}

.options-header p {
  margin: 6px 0 0;
  max-width: 40rem;
  color: var(--landing-text-dim);
  font-size: 13px;
  line-height: 1.45;
}

.options-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}

.option-card {
  min-width: 0;
  padding: 14px 14px 16px;
  border-radius: 14px;
  border: 1px solid var(--landing-border);
  background: linear-gradient(
    180deg,
    rgba(20, 31, 51, 0.78),
    rgba(10, 17, 30, 0.86)
  );
  box-shadow: 0 18px 40px rgba(0, 0, 0, 0.28);
}

.option-card--wide {
  grid-column: 1 / -1;
}

.option-card h2 {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 0 0 12px;
  font-size: 13px;
  font-weight: 600;
}

.option-card h2::before {
  content: '';
  width: 3px;
  height: 14px;
  border-radius: 2px;
  background: linear-gradient(180deg, #6aa8ff 0%, #2563eb 100%);
}

.option-fields {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.option-hint {
  margin: 0 0 8px;
  color: var(--landing-text-faint);
  font-size: 12px;
  line-height: 1.45;
}

.option-hint--block {
  margin-top: 14px;
}

.switch-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px 18px;
}

.switch-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  min-width: 0;
}

.switch-copy {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
  font-size: 13px;
  font-weight: 600;
}

.switch-copy .option-hint {
  margin: 0;
  font-weight: 400;
}

.switch {
  position: relative;
  flex-shrink: 0;
  width: 36px;
  height: 20px;
  padding: 0;
  border: 1px solid var(--landing-border-strong);
  border-radius: 999px;
  background: rgba(7, 12, 22, 0.7);
  cursor: pointer;
}

.switch[aria-checked='true'] {
  background: rgba(37, 99, 235, 0.85);
  border-color: transparent;
}

.switch-knob {
  position: absolute;
  top: 2px;
  inset-inline-start: 2px;
  width: 14px;
  height: 14px;
  border-radius: 50%;
  background: #e9eefb;
  transition: inset-inline-start 0.15s ease;
}

.switch[aria-checked='true'] .switch-knob {
  inset-inline-start: 18px;
}

.osnap-grid {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.osnap-chip {
  padding: 6px 10px;
  border: 1px solid var(--landing-border-strong);
  border-radius: 999px;
  background: rgba(7, 12, 22, 0.45);
  color: var(--landing-text-dim);
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
}

.osnap-chip.is-active {
  background: rgba(59, 130, 246, 0.22);
  color: #9cc4ff;
  border-color: transparent;
}

.mouse-host {
  --ml-ui-text: var(--landing-text);
  --ml-ui-text-muted: var(--landing-text-dim);
  --ml-ui-border: var(--landing-border-strong);
  --ml-ui-bg: rgba(7, 12, 22, 0.55);
  --ml-ui-bg-muted: rgba(7, 12, 22, 0.35);
  --ml-ui-accent: #3b82f6;
  --ml-ui-danger: #f0a0a0;
}

.mouse-host :deep(.ml-ui-dialog-btn) {
  margin-top: 4px;
  background: rgba(7, 12, 22, 0.55);
  color: var(--landing-text);
  border: 1px solid var(--landing-border-strong);
}

@media (max-width: 800px) {
  .options-page {
    padding: 4px 12px 20px;
  }

  .options-grid,
  .switch-grid {
    grid-template-columns: 1fr;
  }

  .option-card--wide {
    grid-column: auto;
  }
}
</style>
