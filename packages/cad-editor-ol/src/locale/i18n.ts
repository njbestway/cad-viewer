import { AcApI18n, type AcApLocale } from '@mlightcad/cad-simple-viewer'
import { AcDbEntity } from '@mlightcad/data-model'
import { setLocale as setUiComponentsLocale } from '@mlightcad/ui-components'
import { createI18n } from 'vue-i18n'

import arCommand from './ar/command'
import arDialog from './ar/dialog'
import arEntity from './ar/entity'
import arMain from './ar/main'
import csCommand from './cs/command'
import csDialog from './cs/dialog'
import csEntity from './cs/entity'
import csMain from './cs/main'
import enCommand from './en/command'
import enDialog from './en/dialog'
import enEntity from './en/entity'
import enMain from './en/main'
import { pluralRules } from './pluralRules'
import trCommand from './tr/command'
import trDialog from './tr/dialog'
import trEntity from './tr/entity'
import trMain from './tr/main'
import zhCommand from './zh/command'
import zhDialog from './zh/dialog'
import zhEnity from './zh/entity'
import zhMain from './zh/main'

/**
 * cad-editor-ol ships Chinese only: the startup locale is fixed to 'zh'
 * (no browser/localStorage detection and no language switcher UI).
 * Other locale bundles are kept solely as fallback messages.
 */
const getInitialLocale = (): AcApLocale => 'zh'

/**
 * Top-level `toolbar.*` chrome keys resolved at runtime by the shared
 * AcUiToolbar (collapse toggle / overflow flyout). They live outside the
 * `main.*` namespace because AcUiToolbar looks them up by bare key.
 */
const toolbarMessages = {
  en: {
    collapse: 'Collapse toolbar',
    expand: 'Expand toolbar',
    moreOverflow: 'More tools'
  },
  zh: {
    collapse: '收起工具栏',
    expand: '展开工具栏',
    moreOverflow: '更多工具'
  },
  tr: {
    collapse: 'Araç çubuğunu daralt',
    expand: 'Araç çubuğunu genişlet',
    moreOverflow: 'Diğer araçlar'
  },
  cs: {
    collapse: 'Sbalit panel nástrojů',
    expand: 'Rozbalit panel nástrojů',
    moreOverflow: 'Další nástroje'
  },
  ar: {
    collapse: 'طي شريط الأدوات',
    expand: 'توسيع شريط الأدوات',
    moreOverflow: 'المزيد من الأدوات'
  }
}

const messages = {
  en: {
    main: enMain,
    command: enCommand,
    dialog: enDialog,
    entity: enEntity,
    toolbar: toolbarMessages.en
  },
  zh: {
    main: zhMain,
    command: zhCommand,
    dialog: zhDialog,
    entity: zhEnity,
    toolbar: toolbarMessages.zh
  },
  tr: {
    main: trMain,
    command: trCommand,
    dialog: trDialog,
    entity: trEntity,
    toolbar: toolbarMessages.tr
  },
  cs: {
    main: csMain,
    command: csCommand,
    dialog: csDialog,
    entity: csEntity,
    toolbar: toolbarMessages.cs
  },
  ar: {
    main: arMain,
    command: arCommand,
    dialog: arDialog,
    entity: arEntity,
    toolbar: toolbarMessages.ar
  }
}

AcApI18n.mergeLocaleMessage('en', messages.en)
AcApI18n.mergeLocaleMessage('zh', messages.zh)
AcApI18n.mergeLocaleMessage('tr', messages.tr)
AcApI18n.mergeLocaleMessage('cs', messages.cs)
AcApI18n.mergeLocaleMessage('ar', messages.ar)

const initialLocale = getInitialLocale()

export const i18n = createI18n({
  legacy: false,
  messages: AcApI18n.messages,
  locale: initialLocale,
  fallbackLocale: 'en',
  pluralRules,
  allowComposition: true,
  globalInjection: true
})

/**
 * vue-i18n follows {@link AcApI18n} — never the other way around.
 * All locale changes must go through {@link AcApI18n.setCurrentLocale}.
 * ui-components keeps its own locale for built-in chrome (palette dock menu,
 * overflow-tabs button), so it must be synced here as well.
 */
AcApI18n.events.localeChanged.addEventListener(args => {
  i18n.global.locale.value = args.new
  setUiComponentsLocale(args.new)
})

// Align the engine with the UI startup locale (no-ops when already equal).
AcApI18n.setCurrentLocale(initialLocale)
// setCurrentLocale no-ops when the locale is unchanged, so align the
// ui-components chrome locale explicitly for the startup locale too.
setUiComponentsLocale(initialLocale)

export const entityName = (entity: AcDbEntity) => {
  const t = i18n.global.t
  const key = 'entity.entityName.' + entity.type
  return t(key, entity.type, { missingWarn: false })
}

export const entityPropName = (name: string) => {
  const t = i18n.global.t
  const key = 'entity.property.' + name
  return t(key, name, { missingWarn: false })
}

export const entityPropEnum = (name: string) => {
  const t = i18n.global.t
  const key = 'entity.enum.' + name
  return t(key, name, { missingWarn: true })
}

export const colorName = (colorKeyName: string) => {
  const normalizedSymbolicColor = colorKeyName.trim().toLowerCase()

  if (i18n.global.locale.value === 'ar') {
    if (normalizedSymbolicColor === 'bylayer') return 'حسب الطبقة'
    if (normalizedSymbolicColor === 'byblock') return 'حسب الكتلة'
  }
  const value = colorKeyName.trim()

  // Numeric values are AutoCAD Color Index (ACI) values.
  // They are identifiers, not locale message keys.
  if (/^\d+$/.test(value)) {
    return value
  }

  if (value === 'ByLayer' || value === 'ByBlock') {
    return value
  }

  const t = i18n.global.t
  const key = 'entity.color.' + value.toLowerCase()
  return t(key, value, {
    missingWarn: false,
    fallbackWarn: false
  })
}
export const toolPaletteTitle = (name: string) => {
  const t = i18n.global.t
  const key = `main.toolPalette.${name}.title`
  return t(key, name, { missingWarn: false })
}

export const toolPaletteTabName = (name: string) => {
  const t = i18n.global.t
  const key = `main.toolPalette.${name}.tab`
  return t(key, name, { missingWarn: false })
}

export default i18n
