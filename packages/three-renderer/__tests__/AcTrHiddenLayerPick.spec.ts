/**
 * Layer off/frozen sets `visible = false` on the owning THREE group, but
 * THREE.js raycasters do not skip invisible objects. Pick entry points must
 * gate on group / ancestor visibility so hidden entities stay unpickable.
 */
import * as THREE from 'three'

import { AcTrBatchedGroup } from '../src/batch/AcTrBatchedGroup'
import { AcTrMeshGlyphWorldBatch } from '../src/batch/AcTrMeshGlyphWorldBatch'
import { AcTrEntity } from '../src/object/AcTrEntity'
import { AcTrRenderContext } from '../src/renderer/AcTrRenderContext'

function createLineEntity(objectId: string): AcTrEntity {
  const entity = new AcTrEntity(new AcTrRenderContext())
  entity.objectId = objectId
  entity.visible = true
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute(
    'position',
    new THREE.Float32BufferAttribute([0, 0, 0, 100, 0, 0], 3)
  )
  entity.add(new THREE.LineSegments(geometry, new THREE.LineBasicMaterial()))
  return entity
}

function createOrthoRaycaster(x: number, y: number): THREE.Raycaster {
  const raycaster = new THREE.Raycaster()
  const camera = new THREE.OrthographicCamera(-200, 200, 200, -200, 0.1, 1000)
  camera.position.set(x, y, 100)
  camera.lookAt(x, y, 0)
  camera.updateMatrixWorld(true)
  raycaster.setFromCamera(new THREE.Vector2(0, 0), camera)
  raycaster.params.Line.threshold = 2
  return raycaster
}

describe('AcTrBatchedGroup hidden-group pick', () => {
  it('does not ray-pick entities while the group is invisible', () => {
    const group = new AcTrBatchedGroup()
    group.addEntity(createLineEntity('line-1'))
    const raycaster = createOrthoRaycaster(50, 0)

    expect(group.isIntersectWith('line-1', raycaster)).toBe(true)

    group.visible = false
    expect(group.isIntersectWith('line-1', raycaster)).toBe(false)

    group.visible = true
    expect(group.isIntersectWith('line-1', raycaster)).toBe(true)
  })
})

describe('AcTrMeshGlyphWorldBatch hidden-layer pick', () => {
  function makeGlyphBatch() {
    const batch = new AcTrMeshGlyphWorldBatch()
    const geometry = new THREE.BoxGeometry(1, 1, 1)
    const material = new THREE.MeshBasicMaterial()
    const matrix = new Float32Array(new THREE.Matrix4().identity().elements)
    batch.enqueue([matrix], geometry, material, {
      objectId: 'text-1',
      layerName: 'TEXT'
    })
    const layerGroup = new THREE.Group()
    const fallback = new THREE.Group()
    batch.flush(fallback, () => layerGroup)
    const raycaster = new THREE.Raycaster(
      new THREE.Vector3(0, 0, 10),
      new THREE.Vector3(0, 0, -1)
    )
    const queryBox = { minX: -1, minY: -1, maxX: 1, maxY: 1 }
    return { batch, geometry, material, layerGroup, raycaster, queryBox }
  }

  it('does not ray-pick mesh glyphs while the owning layer group is invisible', () => {
    const parts = makeGlyphBatch()
    const { batch, layerGroup, raycaster } = parts

    expect(batch.intersectsObjectId('text-1', raycaster)).toBe(true)

    layerGroup.visible = false
    expect(batch.intersectsObjectId('text-1', raycaster)).toBe(false)

    layerGroup.visible = true
    expect(batch.intersectsObjectId('text-1', raycaster)).toBe(true)

    batch.dispose()
    parts.geometry.dispose()
    parts.material.dispose()
  })

  it('excludes mesh glyphs on invisible layers from box queries', () => {
    const parts = makeGlyphBatch()
    const { batch, layerGroup, queryBox } = parts

    expect(batch.queryObjectIdsIntersectingBox(queryBox)).toEqual(['text-1'])

    layerGroup.visible = false
    expect(batch.queryObjectIdsIntersectingBox(queryBox)).toEqual([])

    layerGroup.visible = true
    expect(batch.queryObjectIdsIntersectingBox(queryBox)).toEqual(['text-1'])

    batch.dispose()
    parts.geometry.dispose()
    parts.material.dispose()
  })
})
