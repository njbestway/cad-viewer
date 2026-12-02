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
import { computed, onMounted, onUnmounted, ref } from 'vue'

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
 * selection into property lists, refreshes on database events (edits, undo,
 * layer changes) and applies panel edits through the entity service as one
 * undoable step.
 */
export function useEntityPropertiesPanel() {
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

  const propertyRows = computed(() => {
    databaseRevision.value
    const list: AcDbEntityProperties[] = []
    const locked: boolean[] = []
    const ids: AcDbObjectId[] = []
    const db = AcApDocManager.instance.curDocument?.database
    if (!db) return { list, locked, ids }
    const blockTable = db.tables.blockTable
    for (const id of selectionSet.value) {
      // getEntityById works for entities in any layout (model or paper space)
      const entity = blockTable.getEntityById(id)
      if (!entity) continue
      list.push(blankMixedConstantWidth(entity.properties))
      locked.push(AcApLayerService.isEntityOnLockedLayer(db, entity))
      ids.push(id)
    }
    return { list, locked, ids }
  })
  const properties = computed(() => propertyRows.value.list)
  const propertyEntityLocked = computed(() => propertyRows.value.locked)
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
    const ids = mlResolvePropertyEditTargets(propertyRows.value.ids, update)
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
    properties,
    propertyEntityLocked,
    propertyDatabase,
    layerOptions,
    propertiesEditable,
    handleUpdateProperty
  }
}

/**
 * AutoCAD's Properties palette leaves Global Width blank when the polyline's
 * segment widths are not uniform. The data-model accessor falls back to 0 in
 * that case, which reads like a real zero width; surface undefined instead so
 * the float editor renders empty. `entity.properties` builds a fresh object
 * per call, so wrapping the accessor here stays local to the panel and never
 * leaks into the database or the write path.
 */
function blankMixedConstantWidth(
  properties: AcDbEntityProperties
): AcDbEntityProperties {
  const geometry = properties.groups.find(g => g.groupName === 'geometry')
  const constantWidth = geometry?.properties.find(
    p => p.name === 'constantWidth'
  )
  const vertices = geometry?.properties.find(p => p.name === 'vertices')
  if (!constantWidth || !vertices) return properties
  const items = vertices.accessor.get() as
    | { startWidth?: number; endWidth?: number }[]
    | undefined
  if (!items || items.length === 0) return properties
  // Mirror AcDbPolyline.resolveConstantWidth: a tapered segment or differing
  // per-vertex widths mean there is no single constant width to display.
  let common: number | undefined
  for (const item of items) {
    const start = item.startWidth ?? 0
    const end = item.endWidth ?? 0
    if (start !== end || (common != null && common !== start)) {
      constantWidth.accessor = {
        ...constantWidth.accessor,
        get: () => undefined
      }
      break
    }
    common = start
  }
  return properties
}