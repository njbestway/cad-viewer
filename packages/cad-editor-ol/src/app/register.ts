import {
  AcApDocManager,
  type AcApPluginManager,
  AcEdCommandStack,
  AcEdMTextEditor
} from '@mlightcad/cad-simple-viewer'
import { markRaw } from 'vue'

import {
  AcApActivityCmd,
  AcApAddSelectedCmd,
  AcApAlignCmd,
  AcApAttDefCmd,
  AcApAttEditCmd,
  AcApBDetectCmd,
  AcApBeditCmd,
  AcApBoundaryCmd,
  AcApBreakCmd,
  AcApBSearchCmd,
  AcApCenterLineCmd,
  AcApCenterMarkCmd,
  AcApClassicGroupCmd,
  AcApCountListCmd,
  AcApDataExtractionCmd,
  AcApDimStyleCmd,
  AcApDivideCmd,
  AcApDrawingUnitsCmd,
  AcApDrawOrderCmd,
  AcApFilterCmd,
  AcApFindCmd,
  AcApInsertPaletteCmd,
  AcApLayerStateCmd,
  AcApLayerStatesCmd,
  AcApLengthenCmd,
  AcApMarkupPanelCmd,
  AcApMatchPropCmd,
  AcApMeasureCmd,
  AcApMeasurementPanelCmd,
  AcApMemCmd,
  AcApMissedDataCmd,
  AcApMLeaderStyleCmd,
  AcApNewViewCmd,
  AcApOpenPerfCmd,
  AcApOverkillCmd,
  AcApPointStyleCmd,
  AcApPropertiesCmd,
  AcApPurgeCmd,
  AcApQSelectCmd,
  AcApQuickPropertiesCmd,
  AcApSaveDwgCmd,
  AcApSelectSimilarCmd,
  AcApTextStyleCmd,
  AcApUcsManCmd,
  AcApViewCmd,
  AcApXrefCmd,
  hatchRibbonCommand
} from '../command'
import {
  createMlColorIndexPickerToolbarFactory,
  MlAttDefDlg,
  MlAttEditDlg,
  MlBConvertDlg,
  MlClassicGroupDlg,
  MlDataExtractionDlg,
  MlDimStyleDlg,
  MlDrawingUnitsDlg,
  MlFilterDlg,
  MlLayerStatesDlg,
  MlMatchPropDlg,
  MlMLeaderStyleDlg,
  MlNewViewDlg,
  MlPointStyleDlg,
  MlPurgeDlg,
  MlQuickSelectDlg,
  MlTextStyleDlg,
  MlUcsManagerDlg,
  MlViewManagerDlg
} from '../component'
import { useDialogManager } from '../composable'
import { startActivityRecording } from '../composable/useActivity'
import { i18n } from '../locale'
import { store } from './store'

let isCommandRegistered = false
export const registerCmds = () => {
  if (!isCommandRegistered) {
    const register = AcApDocManager.instance.commandManager
    register.addCommand(
      AcEdCommandStack.SYSTEMT_COMMAND_GROUP_NAME,
      'layer',
      'layer',
      new AcApLayerStateCmd()
    )
    register.addCommand(
      AcEdCommandStack.SYSTEMT_COMMAND_GROUP_NAME,
      'hatch',
      'hatch',
      hatchRibbonCommand
    )
    register.addCommand(
      AcEdCommandStack.SYSTEMT_COMMAND_GROUP_NAME,
      'md',
      'md',
      new AcApMissedDataCmd()
    )
    register.addCommand(
      AcEdCommandStack.SYSTEMT_COMMAND_GROUP_NAME,
      'xref',
      'xref',
      new AcApXrefCmd()
    )
    register.addCommand(
      AcEdCommandStack.SYSTEMT_COMMAND_GROUP_NAME,
      'pttype',
      'pttype',
      new AcApPointStyleCmd()
    )
    register.addCommand(
      AcEdCommandStack.SYSTEMT_COMMAND_GROUP_NAME,
      'qselect',
      'qselect',
      new AcApQSelectCmd()
    )
    register.addCommand(
      AcEdCommandStack.SYSTEMT_COMMAND_GROUP_NAME,
      'units',
      'units',
      new AcApDrawingUnitsCmd()
    )
    register.addCommand(
      AcEdCommandStack.SYSTEMT_COMMAND_GROUP_NAME,
      'properties',
      'properties',
      new AcApPropertiesCmd()
    )
    register.addCommand(
      AcEdCommandStack.SYSTEMT_COMMAND_GROUP_NAME,
      'insert',
      'insert',
      new AcApInsertPaletteCmd(),
      'blockspalette'
    )
    register.addCommand(
      AcEdCommandStack.SYSTEMT_COMMAND_GROUP_NAME,
      'find',
      'find',
      new AcApFindCmd()
    )
    register.addCommand(
      AcEdCommandStack.SYSTEMT_COMMAND_GROUP_NAME,
      'countlist',
      'countlist',
      new AcApCountListCmd()
    )
    register.addCommand(
      AcEdCommandStack.SYSTEMT_COMMAND_GROUP_NAME,
      'markuppanel',
      'markuppanel',
      new AcApMarkupPanelCmd()
    )
    register.addCommand(
      AcEdCommandStack.SYSTEMT_COMMAND_GROUP_NAME,
      'measurementpanel',
      'measurementpanel',
      new AcApMeasurementPanelCmd()
    )
    register.addCommand(
      AcEdCommandStack.SYSTEMT_COMMAND_GROUP_NAME,
      'mem',
      'mem',
      new AcApMemCmd(),
      'memstat'
    )
    register.addCommand(
      AcEdCommandStack.SYSTEMT_COMMAND_GROUP_NAME,
      'openperf',
      'openperf',
      new AcApOpenPerfCmd(),
      ['openprofile', 'openprofui']
    )
    register.addCommand(
      AcEdCommandStack.SYSTEMT_COMMAND_GROUP_NAME,
      'style',
      'style',
      new AcApTextStyleCmd(),
      'st'
    )
    register.addCommand(
      AcEdCommandStack.SYSTEMT_COMMAND_GROUP_NAME,
      'attedit',
      'attedit',
      new AcApAttEditCmd(),
      ['eattedit', 'ate']
    )
    register.addCommand(
      AcEdCommandStack.SYSTEMT_COMMAND_GROUP_NAME,
      'attdef',
      'attdef',
      new AcApAttDefCmd(),
      'ddattdef'
    )
    register.addCommand(
      AcEdCommandStack.SYSTEMT_COMMAND_GROUP_NAME,
      'savedwg',
      'savedwg',
      new AcApSaveDwgCmd(),
      'qsave'
    )
    register.addCommand(
      AcEdCommandStack.SYSTEMT_COMMAND_GROUP_NAME,
      'classicgroup',
      'classicgroup',
      new AcApClassicGroupCmd()
    )
    // DIMSTYLE is also registered as a sysvar command. Replace it so the
    // name opens the Dimension Style Manager instead of a value prompt.
    register.removeCmd(AcEdCommandStack.SYSTEMT_COMMAND_GROUP_NAME, 'dimstyle')
    register.addCommand(
      AcEdCommandStack.SYSTEMT_COMMAND_GROUP_NAME,
      'dimstyle',
      'dimstyle',
      new AcApDimStyleCmd(),
      'ddim'
    )
    register.addCommand(
      AcEdCommandStack.SYSTEMT_COMMAND_GROUP_NAME,
      'mleaderstyle',
      'mleaderstyle',
      new AcApMLeaderStyleCmd(),
      'mls'
    )
    register.addCommand(
      AcEdCommandStack.SYSTEMT_COMMAND_GROUP_NAME,
      'view',
      'view',
      new AcApViewCmd(),
      'ddview'
    )
    register.addCommand(
      AcEdCommandStack.SYSTEMT_COMMAND_GROUP_NAME,
      'newview',
      'newview',
      new AcApNewViewCmd()
    )
    register.addCommand(
      AcEdCommandStack.SYSTEMT_COMMAND_GROUP_NAME,
      'ucsman',
      'ucsman',
      new AcApUcsManCmd(),
      'dducs'
    )
    register.addCommand(
      AcEdCommandStack.SYSTEMT_COMMAND_GROUP_NAME,
      'bsearch',
      'bsearch',
      new AcApBSearchCmd(),
      'bconvert'
    )
    register.addCommand(
      AcEdCommandStack.SYSTEMT_COMMAND_GROUP_NAME,
      'bdetect',
      'bdetect',
      new AcApBDetectCmd()
    )
    register.addCommand(
      AcEdCommandStack.SYSTEMT_COMMAND_GROUP_NAME,
      'matchprop',
      'matchprop',
      new AcApMatchPropCmd(),
      'ma'
    )
    register.addCommand(
      AcEdCommandStack.SYSTEMT_COMMAND_GROUP_NAME,
      'purge',
      'purge',
      new AcApPurgeCmd(),
      'pu'
    )
    register.addCommand(
      AcEdCommandStack.SYSTEMT_COMMAND_GROUP_NAME,
      'layerstate',
      'layerstate',
      new AcApLayerStatesCmd()
    )
    register.addCommand(
      AcEdCommandStack.SYSTEMT_COMMAND_GROUP_NAME,
      'selectsimilar',
      'selectsimilar',
      new AcApSelectSimilarCmd()
    )
    register.addCommand(
      AcEdCommandStack.SYSTEMT_COMMAND_GROUP_NAME,
      'filter',
      'filter',
      new AcApFilterCmd(),
      'fi'
    )
    register.addCommand(
      AcEdCommandStack.SYSTEMT_COMMAND_GROUP_NAME,
      'addselected',
      'addselected',
      new AcApAddSelectedCmd()
    )
    register.addCommand(
      AcEdCommandStack.SYSTEMT_COMMAND_GROUP_NAME,
      'draworder',
      'draworder',
      new AcApDrawOrderCmd(),
      'dr'
    )
    register.addCommand(
      AcEdCommandStack.SYSTEMT_COMMAND_GROUP_NAME,
      'boundary',
      'boundary',
      new AcApBoundaryCmd(),
      'bo'
    )
    register.addCommand(
      AcEdCommandStack.SYSTEMT_COMMAND_GROUP_NAME,
      'overkill',
      'overkill',
      new AcApOverkillCmd()
    )
    register.addCommand(
      AcEdCommandStack.SYSTEMT_COMMAND_GROUP_NAME,
      'quickproperties',
      'quickproperties',
      new AcApQuickPropertiesCmd(),
      'qp'
    )
    register.addCommand(
      AcEdCommandStack.SYSTEMT_COMMAND_GROUP_NAME,
      'centermark',
      'centermark',
      new AcApCenterMarkCmd()
    )
    register.addCommand(
      AcEdCommandStack.SYSTEMT_COMMAND_GROUP_NAME,
      'centerline',
      'centerline',
      new AcApCenterLineCmd()
    )
    register.addCommand(
      AcEdCommandStack.SYSTEMT_COMMAND_GROUP_NAME,
      'break',
      'break',
      new AcApBreakCmd(),
      'br'
    )
    register.addCommand(
      AcEdCommandStack.SYSTEMT_COMMAND_GROUP_NAME,
      'lengthen',
      'lengthen',
      new AcApLengthenCmd(),
      'len'
    )
    register.addCommand(
      AcEdCommandStack.SYSTEMT_COMMAND_GROUP_NAME,
      'divide',
      'divide',
      new AcApDivideCmd(),
      'div'
    )
    register.addCommand(
      AcEdCommandStack.SYSTEMT_COMMAND_GROUP_NAME,
      'measure',
      'measure',
      new AcApMeasureCmd(),
      'me'
    )
    register.addCommand(
      AcEdCommandStack.SYSTEMT_COMMAND_GROUP_NAME,
      'align',
      'align',
      new AcApAlignCmd(),
      'al'
    )
    register.addCommand(
      AcEdCommandStack.SYSTEMT_COMMAND_GROUP_NAME,
      'activityinsights',
      'activityinsights',
      new AcApActivityCmd(),
      'activity'
    )
    register.addCommand(
      AcEdCommandStack.SYSTEMT_COMMAND_GROUP_NAME,
      'dataextraction',
      'dataextraction',
      new AcApDataExtractionCmd(),
      'dx'
    )
    register.addCommand(
      AcEdCommandStack.SYSTEMT_COMMAND_GROUP_NAME,
      'bedit',
      'bedit',
      new AcApBeditCmd(),
      'be'
    )
    isCommandRegistered = true
  }
}

let isDialogRegistered = false
export const registerDialogs = () => {
  if (!isDialogRegistered) {
    const { registerDialog } = useDialogManager()
    registerDialog({
      name: 'PointStyleDlg',
      component: markRaw(MlPointStyleDlg),
      props: {}
    })
    registerDialog({
      name: 'QuickSelectDlg',
      component: markRaw(MlQuickSelectDlg),
      props: {}
    })
    registerDialog({
      name: 'FilterDlg',
      component: markRaw(MlFilterDlg),
      props: {}
    })
    registerDialog({
      name: 'DrawingUnitsDlg',
      component: markRaw(MlDrawingUnitsDlg),
      props: {}
    })
    registerDialog({
      name: 'TextStyleDlg',
      component: markRaw(MlTextStyleDlg),
      props: {}
    })
    registerDialog({
      name: 'AttEditDlg',
      component: markRaw(MlAttEditDlg),
      props: {}
    })
    registerDialog({
      name: 'AttDefDlg',
      component: markRaw(MlAttDefDlg),
      props: {}
    })
    registerDialog({
      name: 'ClassicGroupDlg',
      component: markRaw(MlClassicGroupDlg),
      props: {}
    })
    registerDialog({
      name: 'DimStyleDlg',
      component: markRaw(MlDimStyleDlg),
      props: {}
    })
    registerDialog({
      name: 'MLeaderStyleDlg',
      component: markRaw(MlMLeaderStyleDlg),
      props: {}
    })
    registerDialog({
      name: 'BConvertDlg',
      component: markRaw(MlBConvertDlg),
      props: {}
    })
    registerDialog({
      name: 'ViewManagerDlg',
      component: markRaw(MlViewManagerDlg),
      props: {}
    })
    registerDialog({
      name: 'NewViewDlg',
      component: markRaw(MlNewViewDlg),
      props: {}
    })
    registerDialog({
      name: 'UcsManagerDlg',
      component: markRaw(MlUcsManagerDlg),
      props: {}
    })
    registerDialog({
      name: 'MatchPropDlg',
      component: markRaw(MlMatchPropDlg),
      props: {}
    })
    registerDialog({
      name: 'PurgeDlg',
      component: markRaw(MlPurgeDlg),
      props: {}
    })
    registerDialog({
      name: 'LayerStatesDlg',
      component: markRaw(MlLayerStatesDlg),
      props: {}
    })
    registerDialog({
      name: 'DataExtractionDlg',
      component: markRaw(MlDataExtractionDlg),
      props: {}
    })
    isDialogRegistered = true
  }
}

let isMTextColorPickerRegistered = false
export const registerMTextColorPicker = () => {
  if (!isMTextColorPickerRegistered) {
    AcEdMTextEditor.setDefaultColorPicker(
      createMlColorIndexPickerToolbarFactory()
    )
    isMTextColorPickerRegistered = true
  }
}

let isLazyPluginRegistered = false
let isScriptIntegrationStarted = false

const registerCadScriptIntegration = async (
  pluginManager: AcApPluginManager
) => {
  try {
    await import('@mlightcad/cad-script-plugin/style.css')
    const scriptRegister = await import('@mlightcad/cad-script-plugin/register')

    scriptRegister.setCadScriptPaletteOpener(() => {
      if (
        store.dialogs.layerManager &&
        store.dialogs.activePaletteTab === 'cadScript'
      ) {
        store.dialogs.layerManager = false
        return
      }

      store.dialogs.activePaletteTab = 'cadScript'
      store.dialogs.layerManager = true
    })

    scriptRegister.mergeScriptI18nIntoVueI18n((locale, messages) => {
      i18n.global.mergeLocaleMessage(locale, messages)
    })

    scriptRegister.registerLazyCadScriptPlugin(pluginManager)
    store.features.scriptPlugin = true
  } catch {
    // Optional peer `@mlightcad/cad-script-plugin` is not installed.
  }
}

/**
 * Registers the CAD Script plugin (`cadscript`), which loads on first use of
 * its trigger command. HTML / PDF / SVG export plugins are intentionally not
 * included in this fork.
 *
 * Safe to call multiple times; registration runs once per application lifetime.
 */
export const registerLazyPlugins = () => {
  if (isLazyPluginRegistered) {
    return
  }

  const pluginManager = AcApDocManager.instance.pluginManager

  // Activity Insights records from app start, not from first palette open.
  startActivityRecording(AcApDocManager.instance)

  if (!isScriptIntegrationStarted) {
    isScriptIntegrationStarted = true
    void registerCadScriptIntegration(pluginManager)
  }

  isLazyPluginRegistered = true
}
