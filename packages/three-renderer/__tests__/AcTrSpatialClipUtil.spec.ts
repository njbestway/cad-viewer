import * as THREE from 'three'
import { LineMaterial } from 'three/examples/jsm/lines/LineMaterial.js'
import { LineSegments2 } from 'three/examples/jsm/lines/LineSegments2.js'
import { LineSegmentsGeometry } from 'three/examples/jsm/lines/LineSegmentsGeometry.js'

import {
  acTrApplySpatialClipToObject,
  acTrBoxCompletelyInsideAllPlanes,
  acTrBoxCompletelyOutsidePlanes,
  acTrClipLinePositionsByWorldPlanes,
  acTrClipLineSegments2ByWorldPlanes,
  acTrPlanesFromClipPolygon
} from '../src/util/AcTrSpatialClipUtil'

describe('AcTrSpatialClipUtil', () => {
  it('builds four inward planes for a rectangle', () => {
    const planes = acTrPlanesFromClipPolygon([
      { x: 0, y: 0, z: 0 },
      { x: 10, y: 0, z: 0 },
      { x: 10, y: 5, z: 0 },
      { x: 0, y: 5, z: 0 }
    ])
    expect(planes).toHaveLength(4)

    const inside = new THREE.Vector3(5, 2.5, 0)
    const outside = new THREE.Vector3(11, 2.5, 0)
    for (const plane of planes) {
      expect(plane.distanceToPoint(inside)).toBeGreaterThanOrEqual(-1e-9)
    }
    expect(planes.some(p => p.distanceToPoint(outside) < 0)).toBe(true)
  })

  it('detects boxes completely outside the clip', () => {
    const planes = acTrPlanesFromClipPolygon([
      { x: 0, y: 0 },
      { x: 10, y: 0 },
      { x: 10, y: 10 },
      { x: 0, y: 10 }
    ])
    const outside = new THREE.Box3(
      new THREE.Vector3(20, 20, -1),
      new THREE.Vector3(30, 30, 1)
    )
    const inside = new THREE.Box3(
      new THREE.Vector3(2, 2, -1),
      new THREE.Vector3(4, 4, 1)
    )
    expect(acTrBoxCompletelyOutsidePlanes(outside, planes)).toBe(true)
    expect(acTrBoxCompletelyOutsidePlanes(inside, planes)).toBe(false)
  })

  it('detects boxes wholly inside inverted discard region', () => {
    const planes = acTrPlanesFromClipPolygon(
      [
        { x: 0, y: 0 },
        { x: 10, y: 0 },
        { x: 10, y: 10 },
        { x: 0, y: 10 }
      ],
      true
    )
    const inside = new THREE.Box3(
      new THREE.Vector3(2, 2, -1),
      new THREE.Vector3(4, 4, 1)
    )
    const outside = new THREE.Box3(
      new THREE.Vector3(20, 20, -1),
      new THREE.Vector3(30, 30, 1)
    )
    expect(acTrBoxCompletelyInsideAllPlanes(inside, planes)).toBe(true)
    expect(acTrBoxCompletelyInsideAllPlanes(outside, planes)).toBe(false)
  })

  it('clones materials when applying clip planes', () => {
    const shared = new THREE.MeshBasicMaterial({ color: 0xff0000 })
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), shared)
    const root = new THREE.Object3D()
    root.add(mesh)
    root.updateMatrixWorld(true)

    acTrApplySpatialClipToObject(root, {
      points: [
        { x: -1, y: -1 },
        { x: 1, y: -1 },
        { x: 1, y: 1 },
        { x: -1, y: 1 }
      ]
    })

    const applied = mesh.material as THREE.MeshBasicMaterial
    expect(applied).not.toBe(shared)
    expect(applied.clippingPlanes?.length).toBe(4)
    expect(shared.clippingPlanes).toBeNull()
  })

  it('hides leaves whose bounds lie fully outside the clip', () => {
    const insideMat = new THREE.MeshBasicMaterial()
    const outsideMat = new THREE.MeshBasicMaterial()
    const inside = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), insideMat)
    const outside = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), outsideMat)
    outside.position.set(20, 0, 0)
    const root = new THREE.Object3D()
    root.add(inside)
    root.add(outside)
    root.updateMatrixWorld(true)

    acTrApplySpatialClipToObject(root, {
      points: [
        { x: -2, y: -2 },
        { x: 2, y: -2 },
        { x: 2, y: 2 },
        { x: -2, y: 2 }
      ]
    })

    expect(inside.visible).toBe(true)
    expect(outside.visible).toBe(false)
  })

  it('keeps the exterior when inverted', () => {
    const planes = acTrPlanesFromClipPolygon(
      [
        { x: 0, y: 0, z: 0 },
        { x: 10, y: 0, z: 0 },
        { x: 10, y: 5, z: 0 },
        { x: 0, y: 5, z: 0 }
      ],
      true
    )
    const inside = new THREE.Vector3(5, 2.5, 0)
    const outside = new THREE.Vector3(11, 2.5, 0)
    // Outward normals: interior has negative distance on every plane.
    expect(planes.every(p => p.distanceToPoint(inside) < 0)).toBe(true)
    expect(planes.some(p => p.distanceToPoint(outside) > 0)).toBe(true)
  })

  it('maps block-local clip points through matrixWorld', () => {
    const root = new THREE.Object3D()
    root.position.set(100, 200, 0)
    root.updateMatrixWorld(true)
    const planes = acTrPlanesFromClipPolygon(
      [
        { x: 0, y: 0 },
        { x: 10, y: 0 },
        { x: 10, y: 10 },
        { x: 0, y: 10 }
      ].map(p => {
        const v = new THREE.Vector3(p.x, p.y, 0).applyMatrix4(root.matrixWorld)
        return { x: v.x, y: v.y, z: v.z }
      })
    )
    const inside = new THREE.Vector3(105, 205, 0)
    for (const plane of planes) {
      expect(plane.distanceToPoint(inside)).toBeGreaterThanOrEqual(-1e-9)
    }
  })

  it('CPU-clips LineSegments pairs that straddle the boundary', () => {
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute(
      'position',
      new THREE.Float32BufferAttribute(
        [
          // fully inside
          2, 2, 0, 3, 3, 0,
          // fully outside
          20, 20, 0, 21, 21, 0,
          // straddles right edge (x=10)
          8, 5, 0, 15, 5, 0
        ],
        3
      )
    )
    const planes = acTrPlanesFromClipPolygon([
      { x: 0, y: 0 },
      { x: 10, y: 0 },
      { x: 10, y: 10 },
      { x: 0, y: 10 }
    ])
    const clipped = acTrClipLinePositionsByWorldPlanes(
      geometry,
      new THREE.Matrix4(),
      planes
    )
    expect(clipped).not.toBeNull()
    const pos = clipped!.getAttribute('position')
    // inside + clipped straddle = 2 segments
    expect(pos.count).toBe(4)
    expect(pos.getX(2)).toBeCloseTo(8)
    expect(pos.getX(3)).toBeCloseTo(10)
  })

  it('CPU-clips LineSegments2 instance pairs', () => {
    const geometry = new LineSegmentsGeometry()
    geometry.setPositions([
      2, 2, 0, 3, 3, 0, // inside
      20, 20, 0, 21, 21, 0 // outside
    ])
    const planes = acTrPlanesFromClipPolygon([
      { x: 0, y: 0 },
      { x: 10, y: 0 },
      { x: 10, y: 10 },
      { x: 0, y: 10 }
    ])
    const clipped = acTrClipLineSegments2ByWorldPlanes(
      geometry,
      new THREE.Matrix4(),
      planes
    )
    expect(clipped).not.toBeNull()
    expect(clipped!.attributes.instanceStart.count).toBe(1)
  })

  it('CPU-clips straddling LineSegments2 segments to the boundary', () => {
    const geometry = new LineSegmentsGeometry()
    geometry.setPositions([-5, 0, 0, 5, 0, 0, 20, 0, 0, 25, 0, 0])
    const planes = acTrPlanesFromClipPolygon([
      { x: -1, y: -1 },
      { x: 1, y: -1 },
      { x: 1, y: 1 },
      { x: -1, y: 1 }
    ])
    const clipped = acTrClipLineSegments2ByWorldPlanes(
      geometry,
      new THREE.Matrix4(),
      planes
    )
    expect(clipped).not.toBeNull()
    expect(clipped!.attributes.instanceStart.count).toBe(1)
    expect(clipped!.attributes.instanceStart.getX(0)).toBeCloseTo(-1)
    expect(clipped!.attributes.instanceEnd.getX(0)).toBeCloseTo(1)
  })

  it('CPU-clips merged linework under applySpatialClip', () => {
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute(
      'position',
      new THREE.Float32BufferAttribute(
        [-5, 0, 0, 5, 0, 0, 20, 0, 0, 25, 0, 0],
        3
      )
    )
    const lines = new THREE.LineSegments(
      geometry,
      new THREE.LineBasicMaterial()
    )
    const root = new THREE.Object3D()
    root.add(lines)
    root.updateMatrixWorld(true)

    acTrApplySpatialClipToObject(root, {
      points: [
        { x: -1, y: -1 },
        { x: 1, y: -1 },
        { x: 1, y: 1 },
        { x: -1, y: 1 }
      ]
    })

    expect(lines.visible).toBe(true)
    const pos = lines.geometry.getAttribute('position')
    // Only the straddling segment survives, shortened to [-1,0]–[1,0].
    expect(pos.count).toBe(2)
    expect(pos.getX(0)).toBeCloseTo(-1)
    expect(pos.getX(1)).toBeCloseTo(1)
  })

  it('hides leaves wholly inside the boundary when inverted', () => {
    const insideMat = new THREE.MeshBasicMaterial()
    const outsideMat = new THREE.MeshBasicMaterial()
    const inside = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), insideMat)
    const outside = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), outsideMat)
    outside.position.set(20, 0, 0)
    const root = new THREE.Object3D()
    root.add(inside)
    root.add(outside)
    root.updateMatrixWorld(true)

    acTrApplySpatialClipToObject(root, {
      points: [
        { x: -2, y: -2 },
        { x: 2, y: -2 },
        { x: 2, y: 2 },
        { x: -2, y: 2 }
      ],
      inverted: true
    })

    expect(inside.visible).toBe(false)
    expect(outside.visible).toBe(true)
    const outsideMatApplied = outside.material as THREE.MeshBasicMaterial
    expect(outsideMatApplied.clipIntersection).toBe(true)
  })

  it('CPU-clips LineSegments2 under applySpatialClip', () => {
    const geometry = new LineSegmentsGeometry()
    geometry.setPositions([-5, 0, 0, 5, 0, 0, 20, 0, 0, 25, 0, 0])
    const lines = new LineSegments2(
      geometry,
      new LineMaterial({ color: 0xffffff })
    )
    const root = new THREE.Object3D()
    root.add(lines)
    root.updateMatrixWorld(true)

    acTrApplySpatialClipToObject(root, {
      points: [
        { x: -1, y: -1 },
        { x: 1, y: -1 },
        { x: 1, y: 1 },
        { x: -1, y: 1 }
      ]
    })

    expect(lines.visible).toBe(true)
    expect(
      (lines.geometry as LineSegmentsGeometry).attributes.instanceStart.count
    ).toBe(1)
  })
})
