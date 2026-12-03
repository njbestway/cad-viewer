/**
 * Bulk highlight bucketing: select/unselect of a large id set must group ids
 * by owning layer without probing every layer per id (the O(ids x layers)
 * path froze select-all on large drawings). Small selections keep the
 * per-id probe path, which is cheaper when layers are few or ids are few.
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
      const index = equals
        ? this.items.findIndex(entry => equals(entry, item))
        : this.items.indexOf(item)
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

import { AcCmColor } from '@mlightcad/data-model'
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
      group.addEntity = jest.fn((entity: { objectId: string }) => {
        ids.add(String(entity.objectId))
      })
      group.removeEntity = jest.fn((id: string) => ids.delete(String(id)))
      group.hasEntity = jest.fn((id: string) => ids.has(String(id)))
      group.getEntityIds = jest.fn(() => [...ids])
      Object.defineProperty(group, 'entityCount', {
        get: () => ids.size
      })
      group.select = jest.fn()
      group.selectMany = jest.fn()
      group.unselect = jest.fn()
      group.unselectMany = jest.fn()
      group.computeBoundingBox = jest.fn((target: THREE.Box3) =>
        target.makeEmpty()
      )
      group.clear = jest.fn()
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

import { AcTrLayer } from '../src/view/AcTrLayer'
import { AcTrLayout } from '../src/view/AcTrLayout'

function createLayerInfo(name: string) {
  return {
    name,
    isFrozen: false,
    isOff: false,
    color: new AcCmColor()
  }
}

function createEntity(
  objectId: string,
  layerName: string
): AcTrEntity & { wcsBbox: THREE.Box3 } {
  return {
    objectId,
    layerName,
    ownerId: 'layout-1',
    userData: {},
    visible: true,
    wcsBbox: new THREE.Box3(
      new THREE.Vector3(1, 1, 0),
      new THREE.Vector3(2, 2, 0)
    )
  } as AcTrEntity & { wcsBbox: THREE.Box3 }
}

type BucketCall = [layerName: string, ids: string[]]

function spyOnLayerBuckets(method: 'select' | 'unselect') {
  const calls: BucketCall[] = []
  jest
    .spyOn(AcTrLayer.prototype, method)
    .mockImplementation(function (this: AcTrLayer, ids: string[]) {
      calls.push([this.name, [...ids]])
    })
  return calls
}

function probeCount(layout: AcTrLayout, layerNames: string[]) {
  let total = 0
  for (const name of layerNames) {
    const group = layout.getLayer(name)!.internalObject as unknown as {
      hasEntity: jest.Mock
    }
    total += group.hasEntity.mock.calls.length
  }
  return total
}

/** Eight layers of 250 entities each: 2000 entities total. */
function buildBulkLayout() {
  const layout = new AcTrLayout()
  const layerNames: string[] = []
  const allIds: string[] = []
  for (let l = 0; l < 8; l++) {
    const name = `L${l}`
    layerNames.push(name)
    layout.addLayer(createLayerInfo(name))
    for (let e = 0; e < 250; e++) {
      const id = `${name}-e${e}`
      allIds.push(id)
      layout.addEntity(createEntity(id, name))
    }
  }
  return { layout, layerNames, allIds }
}

describe('AcTrLayout bulk highlight bucketing', () => {
  afterEach(() => {
    jest.restoreAllMocks()
  })

  it('selects a large id set per owning layer without per-id layer probes', () => {
    const { layout, layerNames, allIds } = buildBulkLayout()
    const calls = spyOnLayerBuckets('select')
    const unknown = Array.from({ length: 50 }, (_, i) => `ghost-${i}`)
    const ids = [...allIds].reverse().concat(unknown)

    layout.select(ids)

    expect(probeCount(layout, layerNames)).toBe(0)
    expect(calls).toHaveLength(8)
    for (const [name, bucket] of calls) {
      const expected = allIds.filter(id => id.startsWith(`${name}-`)).sort()
      expect([...bucket].sort()).toEqual(expected)
    }
  })

  it('unselects a large id set with the same inverted bucketing', () => {
    const { layout, layerNames, allIds } = buildBulkLayout()
    const calls = spyOnLayerBuckets('unselect')

    layout.unselect([...allIds])

    expect(probeCount(layout, layerNames)).toBe(0)
    expect(calls).toHaveLength(8)
    for (const [name, bucket] of calls) {
      expect(bucket).toHaveLength(250)
      expect(bucket.every(id => id.startsWith(`${name}-`))).toBe(true)
    }
  })

  it('buckets an INSERT id into every layer that owns a fragment', () => {
    const { layout, allIds } = buildBulkLayout()
    // Same object id registered on two layers, like a decomposed INSERT.
    layout.addEntity(createEntity('insert-x', 'L0'))
    layout.addEntity(createEntity('insert-x', 'L1'))
    const calls = spyOnLayerBuckets('select')

    layout.select([...allIds, 'insert-x'])

    const l0 = calls.find(([name]) => name === 'L0')![1]
    const l1 = calls.find(([name]) => name === 'L1')![1]
    expect(l0.filter(id => id === 'insert-x')).toHaveLength(1)
    expect(l1.filter(id => id === 'insert-x')).toHaveLength(1)
    for (const [name, bucket] of calls) {
      if (name !== 'L0' && name !== 'L1') {
        expect(bucket).not.toContain('insert-x')
      }
    }
  })

  it('keeps the per-id probe path for small selections', () => {
    const layout = new AcTrLayout()
    layout.addLayer(createLayerInfo('A'))
    layout.addLayer(createLayerInfo('B'))
    layout.addEntity(createEntity('a-1', 'A'))
    layout.addEntity(createEntity('b-1', 'B'))
    const calls = spyOnLayerBuckets('select')

    layout.select(['a-1'])

    expect(probeCount(layout, ['A', 'B'])).toBeGreaterThan(0)
    expect(calls).toEqual([['A', ['a-1']]])
  })

  it('keeps the per-id path when layers are few but entities are many', () => {
    const layout = new AcTrLayout()
    layout.addLayer(createLayerInfo('HUGE'))
    const ids: string[] = []
    for (let e = 0; e < 5000; e++) {
      const id = `h-${e}`
      ids.push(id)
      layout.addEntity(createEntity(id, 'HUGE'))
    }
    const calls = spyOnLayerBuckets('select')
    const picked = ids.slice(0, 100)

    layout.select(picked)

    // 100 ids x 1 layer probes beats scanning 5000 owned ids.
    expect(probeCount(layout, ['HUGE'])).toBe(100)
    expect(calls).toHaveLength(1)
    expect([...calls[0][1]].sort()).toEqual([...picked].sort())
  })

  it('does nothing for an empty id set', () => {
    const { layout } = buildBulkLayout()
    const calls = spyOnLayerBuckets('select')

    layout.select([])

    expect(calls).toHaveLength(0)
  })
})