import {
  AcApDocManager,
  AcApLayerService,
  AcEdOpenMode
} from '@mlightcad/cad-simple-viewer'
import {
  type AcDbDatabase,
  type AcDbEntityProperties,
  type AcDbObjectId
} from '@mlightcad/data-model'
import { computed, onMounted, onUnmounted, type Ref,ref } from 'vue'

import { mlBlankMixedConstantWidth, mlFoldCommonProperties } from '../component/palette/entityPropertyDisplay'
import {
  type MlEntityPropertyUpdate,
  mlResolvePropertyEditTargets
} from '../component/palette/entityPropertyEdit'
import { useDocument } from './useDocument'
import { useLayers } from './useLayers'
import { useSelectionSet } from './useSelectionSet'

/**
 * Shared data pipeline behind the entity-properties panels (the Properties
 * palette tab and the QUICKPROPERTIES floating panel): reads the current
 * selection into lightweight selector rows, folds the shared-properties view
 * one graph at a time, builds a single entity's full graph only when shown,
 * refreshes on database events (edits, undo, layer changes) and applies panel
 * edits through the entity service as one undoable step.
 *
 * @param options.enabled - Visibility of the panel backed by this instance.
 * Building one property graph per selected entity is expensive, so while the
 * panel is hidden the pipeline stays idle instead of freezing the UI on
 * select-all of a large drawing.
 */
export function useEntityPropertiesPanel(options?: {
  enabled?: Ref<boolean>
}) {
  const { selectionSet } = useSelectionSet()
  const { openMode: docOpenMode } = useDocument()
  const { layers } = useLayers(AcApDocManager.instance)

  /**
   * Bumped when entities or layers change (palette edits, commands, undo) so
   * the property list re-reads the live values.
   */
  const databaseRevision = ref(0)
  let observedDatabase: AcDbDatabase | undefined
  const bumpDatabaseRevision = () => {
    databaseRevision.value++
  }

  function observeDatabase(db?: AcDbDatabase) {
    if (observedDatabase === db) return
    if (observedDatabase) {
      const events = observedDatabase.events
      events.entityModified.removeEventListener(bumpDatabaseRevision)
      events.entityErased.removeEventListener(bumpDatabaseRevision)
      events.layerAppended.removeEventListener(bumpDatabaseRevision)
      events.layerModified.removeEventListener(bumpDatabaseRevision)
    }
    observedDatabase = db
    if (!db) return
    db.events.entityModified.addEventListener(bumpDatabaseRevision)
    db.events.entityErased.addEventListener(bumpDatabaseRevision)
    db.events.layerAppended.addEventListener(bumpDatabaseRevision)
    db.events.layerModified.addEventListener(bumpDatabaseRevision)
  }

  const handleDocumentActivated = () => {
    observeDatabase(AcApDocManager.instance.curDocument?.database)
    bumpDatabaseRevision()
  }

  onMounted(() => {
    AcApDocManager.instance.events.documentActivated.addEventListener(
      handleDocumentActivated
    )
    handleDocumentActivated()
  })

  onUnmounted(() => {
    AcApDocManager.instance.events.documentActivated.removeEventListener(
      handleDocumentActivated
    )
    observeDatabase(undefined)
  })

  /**
   * The entity-properties panel only renders editable controls when the
   * active document is opened in Write mode; `MlEntityProperties` hides every
   * editor (falling back to read-only text) when `editable` is false. Property
   * writes go through `openEntityForWrite`, which requires Write mode, so
   * gate the editors on it too.
   */
  const propertiesEditable = computed(
    () => docOpenMode.value === AcEdOpenMode.Write
  )

  /**
   * Cheap selection pass: existing ids, selector labels and the locked flag.
   * Labels use the lightweight `type` getter plus the object id (the `handle`
   * property accessor returns exactly that id), so no property graph is built
   * here — one graph per selected entity froze the panel on select-all of a
   * large drawing.
   */
  const selectionRows = computed(() => {
    databaseRevision.value
    const ids: AcDbObjectId[] = []
    const labels: string[] = []
    let anyLocked = false
    if (options?.enabled && !options.enabled.value) {
      return { ids, labels, anyLocked }
    }
    const db = AcApDocManager.instance.curDocument?.database
    if (!db) return { ids, labels, anyLocked }
    const blockTable = db.tables.blockTable
    for (const id of selectionSet.value) {
      // getEntityById works for entities in any layout (model or paper space)
      const entity = blockTable.getEntityById(id)
      if (!entity) continue
      ids.push(id)
      labels.push(`${entity.type}(${id})`)
      if (!anyLocked && AcApLayerService.isEntityOnLockedLayer(db, entity)) {
        anyLocked = true
      }
    }
    return { ids, labels, anyLocked }
  })

  const entityCount = computed(() => selectionRows.value.ids.length)
  const entityLabels = computed(() => selectionRows.value.labels)
  const anyEntityLocked = computed(() => selectionRows.value.anyLocked)

  /**
   * Shared-properties view for a multi-selection: folds one property graph at
   * a time and discards it, abandoning the scan as soon as nothing is shared,
   * so a mixed select-all never materializes the whole selection's graphs.
   */
  const commonProperties = computed<AcDbEntityProperties | null>(() => {
    const { ids } = selectionRows.value
    if (ids.length < 2) return null
    const db = AcApDocManager.instance.curDocument?.database
    if (!db) return null
    const blockTable = db.tables.blockTable
    return mlFoldCommonProperties(
      (function* () {
        for (const id of ids) {
          const entity = blockTable.getEntityById(id)
          if (entity) yield mlBlankMixedConstantWidth(entity.properties)
        }
      })()
    )
  })

  /**
   * Full property graph of one entity, built only when the panel actually
   * shows that entity (single selection or a picked dropdown entry).
   */
  function buildEntityProperties(index: number): AcDbEntityProperties | null {
    databaseRevision.value
    const id = selectionRows.value.ids[index]
    if (id == null) return null
    const db = AcApDocManager.instance.curDocument?.database
    const entity = db?.tables.blockTable.getEntityById(id)
    if (!entity) return null
    return mlBlankMixedConstantWidth(entity.properties)
  }

  /** Lock state of one entity, for the single-entity view. */
  function isEntityLocked(index: number): boolean {
    databaseRevision.value
    const id = selectionRows.value.ids[index]
    if (id == null) return false
    const db = AcApDocManager.instance.curDocument?.database
    if (!db) return false
    return AcApLayerService.isEntityOnLockedLayer(
      db,
      db.tables.blockTable.getEntityById(id)
    )
  }

  const propertyDatabase = computed(
    () => AcApDocManager.instance.curDocument?.database ?? null
  )
  const layerOptions = computed(() =>
    layers.map(layer => ({
      value: layer.name,
      name: layer.name,
      cssColor: layer.cssColor || '#7b8794',
      isOn: layer.isOn,
      isLocked: layer.isLocked,
      isFrozen: layer.isFrozen,
      lineType: layer.linetype
    }))
  )

  /**
   * Applies a palette edit to the selected entities as one undoable edit.
   * The shared entity service skips locked layers and read-only properties,
   * and regenerates dimension blocks after non-general changes.
   */
  function handleUpdateProperty(update: MlEntityPropertyUpdate) {
    if (!propertiesEditable.value) return
    const doc = AcApDocManager.instance.curDocument
    if (!doc) return
    const ids = mlResolvePropertyEditTargets(selectionRows.value.ids, update)
    if (ids.length === 0) return
    doc.entityService.setEntityProperty(
      ids,
      update.groupName,
      update.propertyName,
      update.newValue
    )
    // Values the entity rejected or normalized must show as stored.
    bumpDatabaseRevision()
  }

  return {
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
  }
}