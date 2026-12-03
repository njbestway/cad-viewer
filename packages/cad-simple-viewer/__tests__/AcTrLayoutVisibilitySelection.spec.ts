/**
 * Hidden layers must not be selectable: box selection (spatial search) and
 * click selection (ray intersection) both have to honor layer off/frozen and
 * entity-level scene visibility, matching what the canvas actually draws.
 */
jest.mock('rbush', () => {
  class RBushMock<
    T extends { minX: number; minY: number; maxX: number; maxY: number }
  > {
    private items: T[] = []

    insert(item: T) {
      this.items.push(item)
    }

    load(items: readonly T[]) {
      this.items.push(...items)
    }

    remove(item: T, equals?: (a: T, b: T) => boolean) {
      if (equals) {
        const index = this.items.findIndex(entry => equals(entry, item))
        if (index >= 0) this.items.splice(index, 1)
        return
      }
      const index = this.items.indexOf(item)
      if (index >= 0) this.items.splice(index, 1)
    }

    clear() {
      this.items = []
    }

    search(bbox: { minX: number; minY: number; maxX: number; maxY: number }) {
      return this.items.filter(
        item =>
          !(
            item.maxX < bbox.minX ||
            item.minX > bbox.maxX ||
            item.maxY < bbox.minY ||
            item.minY > bbox.maxY
          )
      )
    }

    collides(bbox: { minX: number; minY: number; maxX: number; maxY: number }) {
      return this.search(bbox).length > 0
    }

    all() {
      return [...this.items]
    }
  }

  return {
    __esModule: true,
    default: RBushMock
  }
})

import { AcCmColor, AcGeBox2d } from '@mlightcad/data-model'
import type { AcTrEntity } from '@mlightcad/three-renderer'
import * as THREE from 'three'

jest.mock('@mlightcad/three-renderer', () => {
  // The factory is hoisted above imports, so require is the only option.
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const THREE = require('three')
  return {
    AcTrBatchedGroup: jest.fn().mockImplementation(() => {
      const group = new THREE.Group()
      const ids = new Set<string>()
      const hidden = new Set<string>()
      group.addEntity = jest.fn((entity: { objectId: string; visible?: boolean }) => {
        // Mirror AcTrBatchedGroup: invisible drawables never allocate batch
        // slots, so the group cannot report their visibility later.
        if (entity.visible === false) return
        ids.add(String(entity.objectId))
      })
      group.removeEntity = jest.fn((id: string) => ids.delete(String(id)))
      // Mirror AcTrBatchedGroup.removeEntities: only registered ids are
      // reported as removed; skipped invisible drawables are ignored.
      group.removeEntities = jest.fn((objectIds: readonly string[]) => {
        const removedObjectIds: string[] = []
        for (const raw of objectIds) {
          const id = String(raw)
          if (ids.delete(id)) removedObjectIds.push(id)
        }
        return { removedObjectIds, affectedBatchCount: 0, optimizeCount: 0 }
      })
      group.hasEntity = jest.fn((id: string) => ids.has(String(id)))
      group.getEntityIds = jest.fn(() => [...ids])
      group.setEntityVisible = jest.fn((id: string, visible: boolean) => {
        if (!ids.has(String(id))) return false
        if (visible) hidden.delete(String(id))
        else hidden.add(String(id))
        return true
      })
      group.getEntityVisible = jest.fn((id: string) =>
        ids.has(String(id)) ? !hidden.has(String(id)) : undefined
      )
      // Geometry-level hit is assumed true; the visibility gate is under test.
      group.isIntersectWith = jest.fn(() => true)
      group.computeBoundingBox = jest.fn((target: THREE.Box3) =>
        target.makeEmpty()
      )
      group.clear = jest.fn()
      group.collectPointObjectWorldBoxes = jest.fn(
        (out: Map<string, THREE.Box3> = new Map()) => out
      )
      group.rerenderPoints = jest.fn()
      return group
    }),
    AcTrCamera: {
      MAX_ABS_DEPTH_Z: 1e8,
      isUsableDepthZ: (z: number) => Number.isFinite(z) && Math.abs(z) <= 1e8
    },
    AcTrGroup: class AcTrGroup {},
    AcTrMTextRenderer: {
      getInstance: () => ({
        intersectMeshGlyphObjectId: () => false
      })
    }
  }
})

import { AcTrLayout } from '../src/view/AcTrLayout'

function createLayerInfo(name = '0') {
  return {
    name,
    isFrozen: false,
    isOff: false,
    color: new AcCmColor()
  }
}

function createEntity(
  objectId: string,
  layerName = '0'
): AcTrEntity & { wcsBbox: THREE.Box3 } {
  return {
    objectId,
    layerName,
    ownerId: 'layout-1',
    userData: {},
    // THREE.Object3D defaults visible to true; drawables always carry it.
    visible: true,
    wcsBbox: new THREE.Box3(
      new THREE.Vector3(1, 1, 0),
      new THREE.Vector3(2, 2, 0)
    )
  } as AcTrEntity & { wcsBbox: THREE.Box3 }
}

function pickBox() {
  return new AcGeBox2d().set({ x: 0, y: 0 }, { x: 3, y: 3 })
}

function searchIds(layout: AcTrLayout, mode?: 'window' | 'crossing') {
  return layout
    .search(pickBox(), mode ? { selectionMode: mode } : undefined)
    .map(item => item.id)
}

describe('AcTrLayout hidden-layer selection', () => {
  it('excludes off-layer entities from box selection and restores them when on', () => {
    const layout = new AcTrLayout()
    layout.addLayer(createLayerInfo('0'))
    layout.addLayer(createLayerInfo('HIDDEN'))
    layout.addEntity(createEntity('e-visible', '0'))
    layout.addEntity(createEntity('e-hidden', 'HIDDEN'))

    expect(searchIds(layout, 'crossing').sort()).toEqual([
      'e-hidden',
      'e-visible'
    ])

    layout.updateLayer({ ...createLayerInfo('HIDDEN'), isOff: true })
    expect(searchIds(layout, 'crossing')).toEqual(['e-visible'])
    expect(searchIds(layout, 'window')).toEqual(['e-visible'])

    layout.updateLayer(createLayerInfo('HIDDEN'))
    expect(searchIds(layout, 'crossing').sort()).toEqual([
      'e-hidden',
      'e-visible'
    ])
  })

  it('excludes frozen-layer entities from box selection', () => {
    const layout = new AcTrLayout()
    layout.addLayer(createLayerInfo('0'))
    layout.addLayer(createLayerInfo('FROZEN'))
    layout.addEntity(createEntity('e-visible', '0'))
    layout.addEntity(createEntity('e-frozen', 'FROZEN'))

    layout.updateLayer({ ...createLayerInfo('FROZEN'), isFrozen: true })
    expect(searchIds(layout, 'crossing')).toEqual(['e-visible'])
    expect(searchIds(layout, 'window')).toEqual(['e-visible'])
  })

  it('excludes entity-level hidden entities even when every layer is on', () => {
    const layout = new AcTrLayout()
    layout.addLayer(createLayerInfo('0'))
    layout.addEntity(createEntity('e-1', '0'))
    layout.addEntity(createEntity('e-2', '0'))

    expect(layout.setEntityVisible('e-1', false)).toBe(true)
    expect(searchIds(layout, 'crossing')).toEqual(['e-2'])

    expect(layout.setEntityVisible('e-1', true)).toBe(true)
    expect(searchIds(layout, 'crossing').sort()).toEqual(['e-1', 'e-2'])
  })

  it('excludes INSERT fragments hidden by INSERT-layer freeze', () => {
    const layout = new AcTrLayout()
    layout.addLayer(createLayerInfo('Wall'))
    layout.addLayer(createLayerInfo('DIM'))

    const onWall = createEntity('insert-a', 'Wall')
    onWall.userData.insertLayerName = 'Wall'
    const onDim = createEntity('insert-a', 'DIM')
    onDim.userData.insertLayerName = 'Wall'
    layout.addEntity(onWall)
    layout.addEntity(onDim)

    layout.updateLayer({ ...createLayerInfo('Wall'), isFrozen: true })
    layout.applyInsertLayerFreeze('Wall', true)
    expect(searchIds(layout, 'crossing')).toEqual([])

    layout.updateLayer(createLayerInfo('Wall'))
    layout.applyInsertLayerFreeze('Wall', false)
    expect(searchIds(layout, 'crossing')).toEqual(['insert-a'])
  })

  it('keeps INSERTs selectable via cross-layer fragments when the INSERT layer is off', () => {
    // AutoCAD-native semantics, not a fidelity gap (Autodesk KB "Objects are
    // still visible even after the layer has been turned off in AutoCAD"):
    // Off hides only fragments whose effective layer is off; block content
    // on other On layers stays visible and selectable. Freeze is the
    // whole-reference hide (covered by the test above).
    const layout = new AcTrLayout()
    layout.addLayer(createLayerInfo('Wall'))
    layout.addLayer(createLayerInfo('DIM'))

    const onWall = createEntity('insert-a', 'Wall')
    onWall.userData.insertLayerName = 'Wall'
    const onDim = createEntity('insert-a', 'DIM')
    onDim.userData.insertLayerName = 'Wall'
    layout.addEntity(onWall)
    layout.addEntity(onDim)

    layout.updateLayer({ ...createLayerInfo('Wall'), isOff: true })
    // The DIM bucket keeps the reference drawable, so the INSERT stays
    // selectable even though its Wall bucket is hidden.
    expect(searchIds(layout, 'crossing')).toEqual(['insert-a'])
    expect(searchIds(layout, 'window')).toEqual(['insert-a'])

    layout.updateLayer(createLayerInfo('Wall'))
    expect(searchIds(layout, 'crossing')).toEqual(['insert-a'])
  })

  it('excludes INSERTs whose fragments all sit on the off layer', () => {
    // With no cross-layer content (everything on the INSERT layer or on
    // layer 0 inheriting it), Off hides the whole reference exactly like
    // AutoCAD, and selection must drop it until the layer is back on.
    const layout = new AcTrLayout()
    layout.addLayer(createLayerInfo('Wall'))

    const onWall = createEntity('insert-b', 'Wall')
    onWall.userData.insertLayerName = 'Wall'
    layout.addEntity(onWall)

    layout.updateLayer({ ...createLayerInfo('Wall'), isOff: true })
    expect(searchIds(layout, 'crossing')).toEqual([])
    expect(searchIds(layout, 'window')).toEqual([])

    layout.updateLayer(createLayerInfo('Wall'))
    expect(searchIds(layout, 'crossing')).toEqual(['insert-b'])
  })

  it('does not ray-pick entities whose only owning layer is hidden', () => {
    const layout = new AcTrLayout()
    layout.addLayer(createLayerInfo('HIDDEN'))
    layout.addEntity(createEntity('e-hidden', 'HIDDEN'))
    const raycaster = new THREE.Raycaster()

    expect(layout.isIntersectWith('e-hidden', raycaster)).toBe(true)

    layout.updateLayer({ ...createLayerInfo('HIDDEN'), isOff: true })
    expect(layout.isIntersectWith('e-hidden', raycaster)).toBe(false)

    layout.updateLayer(createLayerInfo('HIDDEN'))
    expect(layout.isIntersectWith('e-hidden', raycaster)).toBe(true)
  })

  it('keeps spatial ids unknown to every layer group selectable (fail-open)', () => {
    const layout = new AcTrLayout()
    const layer = layout.addLayer(createLayerInfo('0'))
    layout.addEntity(createEntity('e-1', '0'))
    layout.updateLayer({ ...createLayerInfo('0'), isOff: true })
    expect(searchIds(layout, 'crossing')).toEqual([])

    // Deferred / anonymous registrations: the id is indexed but no layer
    // group claims it, so the visibility filter must not drop it.
    const group = layer.internalObject as unknown as { hasEntity: jest.Mock }
    group.hasEntity.mockReturnValue(false)
    expect(searchIds(layout, 'crossing')).toEqual(['e-1'])
  })

  it('excludes load-time invisible entities from box selection', () => {
    const layout = new AcTrLayout()
    layout.addLayer(createLayerInfo('0'))
    layout.addEntity(createEntity('e-visible', '0'))
    const ghost = createEntity('e-ghost', '0')
    ghost.visible = false
    layout.addEntity(ghost)

    // The batched group skipped the drawable, but the spatial index still
    // holds its box; window selection must not pick what never rendered.
    expect(searchIds(layout, 'crossing')).toEqual(['e-visible'])
    expect(searchIds(layout, 'window')).toEqual(['e-visible'])
  })

  it('excludes entities hidden by a rebuild that also changed geometry', () => {
    const layout = new AcTrLayout()
    layout.addLayer(createLayerInfo('0'))
    layout.addEntity(createEntity('e-1', '0'))
    expect(searchIds(layout, 'crossing')).toEqual(['e-1'])

    // Visibility-only edits take the setEntityVisible fast path; a combined
    // edit rebuilds instead, and the group drops the invisible drawable.
    const hidden = createEntity('e-1', '0')
    hidden.visible = false
    expect(layout.updateEntity(hidden)).toBe(true)
    expect(searchIds(layout, 'crossing')).toEqual([])

    const shown = createEntity('e-1', '0')
    expect(layout.updateEntity(shown)).toBe(true)
    expect(searchIds(layout, 'crossing')).toEqual(['e-1'])
  })

  it('restores load-time invisible entities once a rebuild shows them', () => {
    const layout = new AcTrLayout()
    layout.addLayer(createLayerInfo('0'))
    const ghost = createEntity('e-ghost', '0')
    ghost.visible = false
    layout.addEntity(ghost)
    expect(searchIds(layout, 'crossing')).toEqual([])

    const shown = createEntity('e-ghost', '0')
    expect(layout.updateEntity(shown)).toBe(true)
    expect(searchIds(layout, 'crossing')).toEqual(['e-ghost'])

    // Erase must forget the hidden state so a re-append starts clean.
    expect(layout.removeEntity('e-ghost')).toBe(true)
    layout.addEntity(createEntity('e-ghost', '0'))
    expect(searchIds(layout, 'crossing')).toEqual(['e-ghost'])
  })

  it('forgets the hidden record when an invisible entity is erased directly', () => {
    const layout = new AcTrLayout()
    layout.addLayer(createLayerInfo('0'))
    const ghost = createEntity('e-ghost', '0')
    ghost.visible = false
    layout.addEntity(ghost)

    // The batched group never registered the drawable, so layer removal
    // reports false; the hidden record must still be forgotten, otherwise
    // the set grows forever and disables the fast path of the hit filter.
    expect(layout.removeEntity('e-ghost')).toBe(false)
    const hidden = (
      layout as unknown as { _sceneHiddenObjectIds: Set<string> }
    )._sceneHiddenObjectIds
    expect(hidden.has('e-ghost')).toBe(false)
  })

  it('removeEntities forgets hidden records for every requested id', () => {
    // Mixed batch: the visible entity is removed, the invisible one is not
    // reported by any group, yet its hidden record must still be cleared.
    const layout = new AcTrLayout()
    layout.addLayer(createLayerInfo('0'))
    layout.addEntity(createEntity('e-visible', '0'))
    const ghost = createEntity('e-ghost', '0')
    ghost.visible = false
    layout.addEntity(ghost)
    expect(layout.removeEntities(['e-visible', 'e-ghost'])).toEqual([
      'e-visible'
    ])
    const hidden = (
      layout as unknown as { _sceneHiddenObjectIds: Set<string> }
    )._sceneHiddenObjectIds
    expect(hidden.has('e-ghost')).toBe(false)

    // Ghost-only batch: no group removes anything (early return path), but
    // the hidden record must still be forgotten.
    const layout2 = new AcTrLayout()
    layout2.addLayer(createLayerInfo('0'))
    const ghost2 = createEntity('e-ghost', '0')
    ghost2.visible = false
    layout2.addEntity(ghost2)
    expect(layout2.removeEntities(['e-ghost'])).toEqual([])
    const hidden2 = (
      layout2 as unknown as { _sceneHiddenObjectIds: Set<string> }
    )._sceneHiddenObjectIds
    expect(hidden2.has('e-ghost')).toBe(false)
  })
})
