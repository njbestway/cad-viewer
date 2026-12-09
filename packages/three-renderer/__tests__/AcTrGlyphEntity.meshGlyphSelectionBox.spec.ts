import {
  MESH_GLYPH_PLACEMENTS_USERDATA,
  type MTextObject
} from '@mlightcad/mtext-renderer'
import * as THREE from 'three'

const mockPlacementsKey = MESH_GLYPH_PLACEMENTS_USERDATA

jest.mock('../src/renderer/AcTrMTextRenderer', () => ({
  AcTrMTextRenderer: {
    getInstance: jest.fn(() => ({
      getMeshGlyphInstancing: () => true,
      removeMeshGlyphInstances: jest.fn(),
      // Steal placements the way the real enqueue path does, so
      // computeGeometryBox sees no mesh-glyph ink afterwards.
      enqueueMeshGlyphPlacementsFromObject: (object: THREE.Object3D) => {
        object.traverse(node => {
          if (node.userData[mockPlacementsKey]) {
            delete node.userData[mockPlacementsKey]
          }
        })
        return 1
      }
    }))
  }
}))

import type { AcTrBatchDrawPolicy } from '../src/draw/AcTrBatchDrawPolicy'
import { AcTrGlyphEntity } from '../src/object/AcTrGlyphEntity'
import type { AcTrMTextRenderer } from '../src/renderer/AcTrMTextRenderer'
import { AcTrRenderContext } from '../src/renderer/AcTrRenderContext'
import { AcTrStyleManager } from '../src/style/AcTrStyleManager'

const unbatchPolicy: AcTrBatchDrawPolicy = {
  resolveDrawMode: () => 'unbatch'
}

class AcTrTestGlyphEntity extends AcTrGlyphEntity {
  constructor() {
    super(
      new AcTrRenderContext(new AcTrStyleManager(), unbatchPolicy),
      { color: 7, layer: '0' } as never,
      { font: 'txt', widthFactor: 1 } as never
    )
    this.userData.meshGlyphBatchObjectId = 'TEXT'
  }

  exposeAttachRendered(rendered: MTextObject) {
    this.attachRendered(rendered)
  }

  protected getDrawPosition() {
    return { x: 0, y: 0, z: 0 }
  }

  protected renderSync(_renderer: AcTrMTextRenderer): MTextObject {
    return new THREE.Group() as unknown as MTextObject
  }

  protected async renderAsync(
    _renderer: AcTrMTextRenderer
  ): Promise<MTextObject> {
    return new THREE.Group() as unknown as MTextObject
  }

  protected describeRenderFailure() {
    return 'test'
  }
}

describe('AcTrGlyphEntity mesh-glyph selection box', () => {
  it('keeps the placement AABB when the logical renderer box is empty', () => {
    const { glyph, rendered } = createPlacementEntity({
      logical: new THREE.Box3()
    })

    glyph.exposeAttachRendered(rendered)

    expectBoxClose(
      glyph.wcsBbox,
      new THREE.Box3(new THREE.Vector3(10, 20, 0), new THREE.Vector3(14, 22, 0))
    )
  })

  it('unions an overlapping logical box with the placement AABB', () => {
    const { glyph, rendered } = createPlacementEntity({
      logical: new THREE.Box3(
        new THREE.Vector3(10, 18, 0),
        new THREE.Vector3(14, 24, 0)
      )
    })

    glyph.exposeAttachRendered(rendered)

    expectBoxClose(
      glyph.wcsBbox,
      new THREE.Box3(new THREE.Vector3(10, 18, 0), new THREE.Vector3(14, 24, 0))
    )
  })

  it('ignores a disjoint logical box and keeps the placement AABB', () => {
    const { glyph, rendered } = createPlacementEntity({
      logical: new THREE.Box3(
        new THREE.Vector3(100, 100, 0),
        new THREE.Vector3(101, 101, 0)
      )
    })

    glyph.exposeAttachRendered(rendered)

    expectBoxClose(
      glyph.wcsBbox,
      new THREE.Box3(new THREE.Vector3(10, 20, 0), new THREE.Vector3(14, 22, 0))
    )
  })

  it('keeps placement bounds parent-local under a transformed INSERT', () => {
    const insert = new THREE.Object3D()
    insert.position.set(1000, 2000, 0)
    insert.scale.set(2, 2, 1)
    insert.updateMatrixWorld(true)

    const { glyph, rendered } = createPlacementEntity({
      logical: new THREE.Box3()
    })
    insert.add(glyph)
    insert.updateMatrixWorld(true)

    glyph.exposeAttachRendered(rendered)

    // Placement at local (10,20)-(14,22) on the rendered node; entity and
    // rendered sit at identity under the INSERT, so parent-local == that box.
    expectBoxClose(
      glyph.wcsBbox,
      new THREE.Box3(new THREE.Vector3(10, 20, 0), new THREE.Vector3(14, 22, 0))
    )
  })

  it('unions remaining child geometry with the mesh-glyph placement AABB', () => {
    const { glyph, rendered } = createPlacementEntity({
      logical: new THREE.Box3()
    })
    // SHX/line ink that survives InstancedMesh enqueue.
    const lineGeometry = new THREE.BufferGeometry()
    lineGeometry.setAttribute(
      'position',
      new THREE.Float32BufferAttribute([0, 0, 0, 2, 0, 0], 3)
    )
    const line = new THREE.Line(lineGeometry, new THREE.LineBasicMaterial())
    line.position.set(0, 30, 0)
    rendered.add(line)

    glyph.exposeAttachRendered(rendered)

    expectBoxClose(
      glyph.wcsBbox,
      new THREE.Box3(new THREE.Vector3(0, 20, 0), new THREE.Vector3(14, 30, 0))
    )
  })
})

function createPlacementEntity(options: { logical: THREE.Box3 }) {
  const glyph = new AcTrTestGlyphEntity()
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute(
    'position',
    new THREE.Float32BufferAttribute([0, 0, 0, 4, 0, 0, 4, 2, 0, 0, 2, 0], 3)
  )
  const rendered = new THREE.Group() as unknown as MTextObject
  ;(rendered as THREE.Object3D & { box: THREE.Box3 }).box =
    options.logical.clone()
  rendered.userData[MESH_GLYPH_PLACEMENTS_USERDATA] = [
    {
      geometry,
      matrixElements: new Float32Array(
        new THREE.Matrix4().makeTranslation(10, 20, 0).elements
      )
    }
  ]
  rendered.userData.meshGlyphMaterial = new THREE.MeshBasicMaterial()
  return { glyph, rendered }
}

function expectBoxClose(actual: THREE.Box3, expected: THREE.Box3) {
  expect(actual.min.x).toBeCloseTo(expected.min.x, 6)
  expect(actual.min.y).toBeCloseTo(expected.min.y, 6)
  expect(actual.min.z).toBeCloseTo(expected.min.z, 6)
  expect(actual.max.x).toBeCloseTo(expected.max.x, 6)
  expect(actual.max.y).toBeCloseTo(expected.max.y, 6)
  expect(actual.max.z).toBeCloseTo(expected.max.z, 6)
}
