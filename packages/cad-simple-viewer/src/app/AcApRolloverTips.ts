import {
  AcDbDatabase,
  AcDbSystemVariables,
  AcDbSysVarManager
} from '@mlightcad/data-model'

import {
  AcApSettingManager,
  type AcApSettingManagerEventArgs
} from './AcApSettingManager.js'

/**
 * Settings singleton the rollover-tips listener is attached to. Tracked by
 * identity so {@link acapInstallRolloverTipsSync} can rebind after
 * {@link AcApSettingManager.resetInstanceForTesting} replaces the singleton.
 */
let rolloverTipsSyncSettings: AcApSettingManager | null = null

/** Active drawing used when writing registry-scoped {@link AcDbSystemVariables.ROLLOVERTIPS}. */
let rolloverTipsDatabaseProvider: (() => AcDbDatabase | undefined) | null =
  null

let rolloverTipsSysVarListenerAttached = false

function resolveDatabase(
  database?: AcDbDatabase
): AcDbDatabase | undefined {
  return database ?? rolloverTipsDatabaseProvider?.()
}

function writeRolloverTipsSysVar(
  enabled: boolean,
  database?: AcDbDatabase
): void {
  const db = resolveDatabase(database)
  if (!db) return
  const manager = AcDbSysVarManager.instance()
  const next = enabled ? 1 : 0
  const current = Number(
    manager.getVar(AcDbSystemVariables.ROLLOVERTIPS, db)
  )
  if (current === next) return
  manager.setVar(AcDbSystemVariables.ROLLOVERTIPS, next, db)
}

/**
 * Writes {@link AcDbSystemVariables.ROLLOVERTIPS} from the effective
 * `isShowEntityInfo` setting (`0` off, `1` on).
 */
export function acapSyncRolloverTipsFromSettings(
  database?: AcDbDatabase
): void {
  writeRolloverTipsSysVar(
    AcApSettingManager.instance.isShowEntityInfo,
    database
  )
}

/**
 * Shows or hides the entity-info / rollover tooltip card and keeps
 * {@link AcDbSystemVariables.ROLLOVERTIPS} in sync.
 *
 * Prefer this over writing `isShowEntityInfo` alone when a database is
 * available. Status-bar and Options toggles that only change the setting are
 * covered once {@link acapInstallRolloverTipsSync} has run.
 *
 * @param visible - `true` to show rollover tooltips, `false` to hide them
 * @param database - Drawing used for the registry write; falls back to the
 *   provider registered by {@link acapInstallRolloverTipsSync}
 */
export function acapSetEntityInfoVisible(
  visible: boolean,
  database?: AcDbDatabase
): void {
  AcApSettingManager.instance.isShowEntityInfo = visible
  writeRolloverTipsSysVar(visible, database)
}

/**
 * Keeps {@link AcDbSystemVariables.ROLLOVERTIPS} aligned with
 * `isShowEntityInfo`, and the reverse when the sysvar changes (SETVAR /
 * command-line).
 *
 * Safe to call more than once; attaches one settings listener per settings
 * singleton and one sysvar listener for the process. Syncs immediately.
 *
 * @param getDatabase - Returns the active drawing for registry sysvar writes
 */
export function acapInstallRolloverTipsSync(
  getDatabase: () => AcDbDatabase | undefined
): void {
  rolloverTipsDatabaseProvider = getDatabase

  const settings = AcApSettingManager.instance
  if (rolloverTipsSyncSettings !== settings) {
    rolloverTipsSyncSettings = settings
    const onSettingsModified = (args: AcApSettingManagerEventArgs) => {
      if (args.key === 'isShowEntityInfo') {
        acapSyncRolloverTipsFromSettings()
      }
    }
    settings.events.modified.addEventListener(onSettingsModified)
  }

  if (!rolloverTipsSysVarListenerAttached) {
    rolloverTipsSysVarListenerAttached = true
    AcDbSysVarManager.instance().events.sysVarChanged.addEventListener(args => {
      if (args.name.toUpperCase() !== AcDbSystemVariables.ROLLOVERTIPS) {
        return
      }
      const enabled = Number(args.newVal) !== 0
      if (AcApSettingManager.instance.isShowEntityInfo !== enabled) {
        AcApSettingManager.instance.isShowEntityInfo = enabled
      }
    })
  }

  acapSyncRolloverTipsFromSettings()
}
