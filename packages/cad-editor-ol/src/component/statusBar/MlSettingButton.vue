<template>
  <el-tooltip :content="t('main.statusBar.setting.tooltip')" :hide-after="0">
    <el-dropdown
      trigger="click"
      @command="handleCommand"
      @visible-change="returnFocusToViewAfterMenuClose"
    >
      <el-button class="ml-setting-button" :icon="Setting" />
      <template #dropdown>
        <el-dropdown-menu>
          <el-dropdown-item
            :icon="features.isShowStats ? Check : ''"
            command="isShowStats"
          >
            {{ t('main.statusBar.setting.stats') }}
          </el-dropdown-item>
          <el-dropdown-item
            v-if="!isSmallViewport"
            :icon="features.isShowCommandLine ? Check : ''"
            command="isShowCommandLine"
          >
            {{ t('main.statusBar.setting.commandLine') }}
          </el-dropdown-item>
          <el-dropdown-item
            :icon="features.isShowEntityInfo ? Check : ''"
            command="isShowEntityInfo"
          >
            {{ t('main.statusBar.setting.entityInfo') }}
          </el-dropdown-item>
          <el-dropdown-item
            :icon="features.isShowRibbon ? Check : ''"
            command="isShowRibbon"
          >
            {{ t('main.statusBar.setting.ribbon') }}
          </el-dropdown-item>
          <el-dropdown-item
            :icon="features.isShowCoordinate ? Check : ''"
            command="isShowCoordinate"
          >
            {{ t('main.statusBar.setting.coordinate') }}
          </el-dropdown-item>
          <el-dropdown-item
            :icon="features.isShowToolbar ? Check : ''"
            command="isShowToolbar"
          >
            {{ t('main.statusBar.setting.toolbar') }}
          </el-dropdown-item>
          <el-dropdown-item divided command="options">
            {{ t('main.mainMenu.options') }}
          </el-dropdown-item>
        </el-dropdown-menu>
      </template>
    </el-dropdown>
  </el-tooltip>
</template>

<script lang="ts" setup>
import { Check, Setting } from '@element-plus/icons-vue'
import {
  AcApDocManager,
  acapSetCommandLineVisible,
  acapSetEntityInfoVisible,
  acapSetRibbonVisible,
  AcApSettingManager,
  AcApSettings
} from '@mlightcad/cad-simple-viewer'
import {
  ElButton,
  ElDropdown,
  ElDropdownItem,
  ElDropdownMenu,
  ElTooltip
} from 'element-plus'
import { useI18n } from 'vue-i18n'

import { useIsMobile, useSettings } from '../../composable'
import { returnFocusToViewAfterMenuClose } from '../../composable/returnFocusToView'

const { t } = useI18n()
const features = useSettings()
const { isSmallViewport } = useIsMobile()

/** Toggles owned by this menu; `options` opens the shared Options dialog. */
type SettingMenuCommand = keyof AcApSettings | 'options'

const handleCommand = (command: SettingMenuCommand) => {
  if (command == 'isShowCoordinate') {
    features.isShowCoordinate = !features.isShowCoordinate
    AcApSettingManager.instance.isShowCoordinate = features.isShowCoordinate
  } else if (command == 'isShowCommandLine') {
    // Shared helpers: RIBBONSTATE / ROLLOVERTIPS stay in sync with the
    // setting. The command line has no registry sysvar, so its helper only
    // writes the setting (one code path across hosts).
    const next = !features.isShowCommandLine
    features.isShowCommandLine = next
    acapSetCommandLineVisible(next)
  } else if (command == 'isShowEntityInfo') {
    const next = !features.isShowEntityInfo
    features.isShowEntityInfo = next
    acapSetEntityInfoVisible(
      next,
      AcApDocManager.instance.curDocument?.database
    )
  } else if (command == 'isShowRibbon') {
    const next = !features.isShowRibbon
    features.isShowRibbon = next
    acapSetRibbonVisible(next)
  } else if (command == 'isShowToolbar') {
    features.isShowToolbar = !features.isShowToolbar
    AcApSettingManager.instance.isShowToolbar = features.isShowToolbar
  } else if (command == 'isShowStats') {
    features.isShowStats = !features.isShowStats
    AcApSettingManager.instance.isShowStats = features.isShowStats
  } else if (command == 'options') {
    AcApDocManager.instance.sendStringToExecute('options')
  }
}
</script>

<style scoped>
.ml-setting-button {
  border: none;
  padding: 0px;
  cursor: pointer;
  width: 30px;
}
</style>
