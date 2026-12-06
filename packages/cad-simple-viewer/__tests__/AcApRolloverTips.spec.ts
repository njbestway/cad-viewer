/**
 * @jest-environment jsdom
 */

import {
  AcDbDatabase,
  AcDbSystemVariables,
  AcDbSysVarManager
} from '@mlightcad/data-model'

import { AcApSettingManager } from '../src/app/AcApSettingManager'
import {
  acapInstallRolloverTipsSync,
  acapSetEntityInfoVisible,
  acapSyncRolloverTipsFromSettings
} from '../src/app/AcApRolloverTips'

function installLocalStorageMock() {
  const store = new Map<string, string>()
  Object.defineProperty(globalThis, 'localStorage', {
    value: {
      getItem: (key: string) => (store.has(key) ? store.get(key)! : null),
      setItem: (key: string, value: string) => {
        store.set(key, String(value))
      },
      removeItem: (key: string) => {
        store.delete(key)
      },
      clear: () => {
        store.clear()
      }
    },
    configurable: true
  })
}

describe('AcApRolloverTips', () => {
  let db: AcDbDatabase

  beforeEach(() => {
    installLocalStorageMock()
    AcApSettingManager.resetInstanceForTesting()
    db = new AcDbDatabase()
  })

  afterEach(() => {
    AcApSettingManager.resetInstanceForTesting()
  })

  it('acapSetEntityInfoVisible writes isShowEntityInfo and ROLLOVERTIPS', () => {
    acapSetEntityInfoVisible(true, db)
    expect(AcApSettingManager.instance.isShowEntityInfo).toBe(true)
    expect(
      AcDbSysVarManager.instance().getVar(
        AcDbSystemVariables.ROLLOVERTIPS,
        db
      )
    ).toBe(1)

    acapSetEntityInfoVisible(false, db)
    expect(AcApSettingManager.instance.isShowEntityInfo).toBe(false)
    expect(
      AcDbSysVarManager.instance().getVar(
        AcDbSystemVariables.ROLLOVERTIPS,
        db
      )
    ).toBe(0)
  })

  it('syncs ROLLOVERTIPS when isShowEntityInfo changes after install', () => {
    acapInstallRolloverTipsSync(() => db)
    acapSetEntityInfoVisible(true, db)

    AcApSettingManager.instance.isShowEntityInfo = false
    expect(
      AcDbSysVarManager.instance().getVar(
        AcDbSystemVariables.ROLLOVERTIPS,
        db
      )
    ).toBe(0)

    AcApSettingManager.instance.isShowEntityInfo = true
    expect(
      AcDbSysVarManager.instance().getVar(
        AcDbSystemVariables.ROLLOVERTIPS,
        db
      )
    ).toBe(1)
  })

  it('syncs isShowEntityInfo when ROLLOVERTIPS changes', () => {
    acapInstallRolloverTipsSync(() => db)
    AcApSettingManager.instance.isShowEntityInfo = false

    AcDbSysVarManager.instance().setVar(
      AcDbSystemVariables.ROLLOVERTIPS,
      1,
      db
    )
    expect(AcApSettingManager.instance.isShowEntityInfo).toBe(true)

    AcDbSysVarManager.instance().setVar(
      AcDbSystemVariables.ROLLOVERTIPS,
      0,
      db
    )
    expect(AcApSettingManager.instance.isShowEntityInfo).toBe(false)
  })

  it('rebinds sync after the settings singleton is reset', () => {
    acapInstallRolloverTipsSync(() => db)
    AcApSettingManager.resetInstanceForTesting()
    acapInstallRolloverTipsSync(() => db)

    AcApSettingManager.instance.isShowEntityInfo = true
    expect(
      AcDbSysVarManager.instance().getVar(
        AcDbSystemVariables.ROLLOVERTIPS,
        db
      )
    ).toBe(1)
  })

  it('acapSyncRolloverTipsFromSettings pushes the setting into the sysvar', () => {
    AcApSettingManager.instance.isShowEntityInfo = false
    AcDbSysVarManager.instance().setVar(
      AcDbSystemVariables.ROLLOVERTIPS,
      1,
      db
    )
    acapSyncRolloverTipsFromSettings(db)
    expect(
      AcDbSysVarManager.instance().getVar(
        AcDbSystemVariables.ROLLOVERTIPS,
        db
      )
    ).toBe(0)
  })
})
