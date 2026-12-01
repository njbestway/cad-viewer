import {
  type AcApContext,
  AcApDocManager,
  type AcApDocument,
  AcApEntityService,
  acapRunServiceEdit,
  hideObjects,
  unisolateObjects
} from '@mlightcad/cad-simple-viewer'
import {
  AcDbBlockReference,
  type AcDbBlockTableRecord,
  type AcDbEntity,
  AcDbObjectId,
  AcGeBox2d
} from '@mlightcad/data-model'
import { computed, shallowRef } from 'vue'

/**
 * Result codes for {@link startBlockEdit}; the caller maps them to localized
 * command messages.
 */
export type MlBlockEditStartResult =
  | 'ok'
  | 'noDocument'
  | 'alreadyEditing'
  | 'notFound'
  | 'protected'

interface MlBlockEditSession {
  blockName: string
  btrId: AcDbObjectId
  /** Document / context captured at start so a tab switch can still clean up. */
  doc: AcApDocument
  context: AcApContext
  /** Model-space ids that existed before the working set was cloned in. */
  baselineIds: Set<AcDbObjectId>
  /** Ids of the clones made from the block definition. */
  cloneIds: Set<AcDbObjectId>
}

const session = shallowRef<MlBlockEditSession | undefined>()
let documentSwitchBound = false

/** Entities currently in the working set (clones + anything added since). */
function workingEntities(s: MlBlockEditSession): AcDbEntity[] {
  const modelSpace = s.doc.database.tables.blockTable.modelSpace
  const result: AcDbEntity[] = []
  for (const entity of modelSpace.newIterator()) {
    if (s.cloneIds.has(entity.objectId) || !s.baselineIds.has(entity.objectId)) {
      result.push(entity)
    }
  }
  return result
}

function bindDocumentSwitchGuard() {
  if (documentSwitchBound) return
  documentSwitchBound = true
  AcApDocManager.instance.events.documentActivated.addEventListener(() => {
    const active = session.value
    // Leaving the document abandons the session: drop the working set and
    // restore isolation in the document it belongs to, never the new one.
    if (active && AcApDocManager.instance.curDocument !== active.doc) {
      discardBlockEdit()
    }
  })
}

/**
 * Opens a block definition for graphical editing (AutoCAD `BEDIT`).
 *
 * The definition's entities are cloned into model space as a working set and
 * everything else is temporarily hidden (session-only isolation — no database
 * or undo changes). All regular draw / modify commands then edit the working
 * set in place. {@link saveBlockEdit} writes the working set back into the
 * block definition and regenerates every INSERT; {@link discardBlockEdit}
 * throws the working set away.
 */
export function startBlockEdit(blockName: string): MlBlockEditStartResult {
  if (session.value) return 'alreadyEditing'
  const editor = AcApDocManager.tryGetInstance()
  const doc = editor?.curDocument
  if (!editor || !doc) return 'noDocument'
  const db = doc.database
  const record = db.tables.blockTable.getAt(blockName)
  if (!record) return 'notFound'
  if (
    record.isModelSapce ||
    record.isPaperSapce ||
    record.isXref ||
    record.name.startsWith('*')
  ) {
    return 'protected'
  }

  const context = editor.context
  const view = context.view
  const modelSpace = db.tables.blockTable.modelSpace
  const baselineIds = new Set<AcDbObjectId>()
  for (const entity of modelSpace.newIterator()) {
    baselineIds.add(entity.objectId)
  }

  const clones: AcDbEntity[] = []
  for (const entity of record.newIterator()) {
    clones.push(entity.clone())
  }
  if (clones.length > 0) {
    acapRunServiceEdit(db, 'BEDIT', () => {
      modelSpace.appendEntity(clones)
    })
    // entityAppended is deferred until the transaction commits; publish now
    // so the working set is visible while the session is still open.
    view.addEntity(clones)
  }

  hideObjects(context, [...baselineIds])
  view.selectionSet.clear()

  if (clones.length > 0) {
    const zoomBox = new AcGeBox2d()
    for (const clone of clones) {
      const ext = clone.geometricExtents
      if (!ext) continue
      zoomBox.expandByPoint({ x: ext.min.x, y: ext.min.y })
      zoomBox.expandByPoint({ x: ext.max.x, y: ext.max.y })
    }
    if (!zoomBox.isEmpty()) {
      // zoomTo margin is in world units: pad by half the block size so the
      // working set sits comfortably inside the viewport at any scale.
      const pad = Math.max(zoomBox.size.x, zoomBox.size.y) * 0.5
      view.zoomTo(zoomBox, pad || 1)
    }
  }

  session.value = {
    blockName: record.name,
    btrId: record.objectId,
    doc,
    context,
    baselineIds,
    cloneIds: new Set(clones.map(clone => clone.objectId))
  }
  bindDocumentSwitchGuard()
  return 'ok'
}

/**
 * Writes the working set back into the block definition as one undoable
 * edit, regenerates all model-space INSERTs of the block, and ends the
 * session.
 *
 * @returns Number of entities stored into the definition.
 */
export function saveBlockEdit(): number {
  const s = session.value
  if (!s) return 0
  const db = s.doc.database
  const blockTable = db.tables.blockTable
  const record = blockTable.getIdAt(s.btrId) as AcDbBlockTableRecord | undefined
  const working = workingEntities(s)
  const view = s.context.view

  if (record) {
    const originalIds: AcDbObjectId[] = []
    for (const entity of record.newIterator()) {
      originalIds.push(entity.objectId)
    }
    const workingIds = working.map(entity => entity.objectId)
    acapRunServiceEdit(db, 'BEDIT', () => {
      if (originalIds.length > 0) record.removeEntity(originalIds)
      if (workingIds.length > 0) {
        blockTable.modelSpace.removeEntity(workingIds)
        record.appendEntity(working)
      }
    })
    // The working set now lives in the definition, not model space: drop its
    // scene drawables, then rebuild every INSERT from the new content.
    if (working.length > 0) view.removeEntity(working)
    const inserts: AcDbEntity[] = []
    for (const entity of blockTable.modelSpace.newIterator()) {
      if (
        entity instanceof AcDbBlockReference &&
        entity.blockName === s.blockName
      ) {
        inserts.push(entity)
      }
    }
    if (inserts.length > 0) view.updateEntity(inserts)
  }

  unisolateObjects(s.context)
  view.zoomToFitDrawing()
  session.value = undefined
  return working.length
}

/** Abandons the working set and restores the hidden drawing content. */
export function discardBlockEdit(): void {
  const s = session.value
  if (!s) return
  const workingIds = workingEntities(s).map(entity => entity.objectId)
  if (workingIds.length > 0) {
    new AcApEntityService(s.doc.database).eraseEntities(workingIds)
  }
  unisolateObjects(s.context)
  s.context.view.zoomToFitDrawing()
  session.value = undefined
}

/** Reactive block-editor session state for the floating editor bar. */
export function useBlockEdit() {
  return {
    session: computed(() => session.value),
    isEditing: computed(() => session.value != null),
    startBlockEdit,
    saveBlockEdit,
    discardBlockEdit
  }
}