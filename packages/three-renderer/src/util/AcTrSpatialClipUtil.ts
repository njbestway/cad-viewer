import * as THREE from 'three'
import { LineSegmentsGeometry } from 'three/examples/jsm/lines/LineSegmentsGeometry.js'

import { AcTrBufferGeometryUtil } from './AcTrBufferGeometryUtil.js'
import { AcTrMaterialUtil } from './AcTrMaterialUtil.js'
import { getSceneDrawableUserData } from './AcTrObjectUserData.js'

/**
 * XCLIP payload written by data-model onto drawn INSERT groups
 * (`userData.spatialClip`).
 */
export interface AcTrSpatialClipUserData {
  points: Array<{ x: number; y: number; z?: number }>
  displayBoundary?: boolean
  /** When true, keep geometry outside the boundary (XCLIP Invert). */
  inverted?: boolean
}

const _edge = new THREE.Vector3()
const _normal = new THREE.Vector3()
const _point = new THREE.Vector3()
const _box = new THREE.Box3()
const _corner = new THREE.Vector3()
const _a = new THREE.Vector3()
const _b = new THREE.Vector3()
const _c = new THREE.Vector3()
const _invMatrix = new THREE.Matrix4()
const _normalMatrix = new THREE.Matrix3()

/**
 * Builds world-space clipping planes that keep the interior of a **convex**
 * polygon (XY). Concave polygons are only approximated by the same edge
 * planes (intersection of half-spaces = convex hull interior); prefer
 * rectangular / convex polygonal XCLIP for WebGL fidelity. PDF export uses
 * path clipping and handles concave boundaries correctly.
 *
 * When `inverted` is true, normals flip so geometry *outside* the boundary is
 * kept (XCLIP Invert clip).
 */
export function acTrPlanesFromClipPolygon(
  points: AcTrSpatialClipUserData['points'],
  inverted = false
): THREE.Plane[] {
  if (points.length < 3) return []

  // Drop duplicate closing vertex.
  let count = points.length
  const first = points[0]
  const last = points[count - 1]
  if (
    first.x === last.x &&
    first.y === last.y &&
    (first.z ?? 0) === (last.z ?? 0)
  ) {
    count -= 1
  }
  if (count < 3) return []

  // Ensure CCW winding so inward normals point into the kept half-spaces.
  let area = 0
  for (let i = 0; i < count; i++) {
    const a = points[i]
    const b = points[(i + 1) % count]
    area += a.x * b.y - b.x * a.y
  }
  const ccw = area >= 0
  // Invert flips which half-space is kept (outside vs inside).
  const keepInterior = !inverted

  const planes: THREE.Plane[] = []
  for (let i = 0; i < count; i++) {
    const a = points[i]
    const b = points[(i + 1) % count]
    _edge.set(b.x - a.x, b.y - a.y, 0)
    if (_edge.lengthSq() < 1e-20) continue
    // Left of directed edge for CCW = interior.
    const inward = ccw
      ? _normal.set(-_edge.y, _edge.x, 0)
      : _normal.set(_edge.y, -_edge.x, 0)
    inward.normalize()
    if (!keepInterior) {
      _normal.negate()
    }
    _point.set(a.x, a.y, a.z ?? 0)
    planes.push(new THREE.Plane().setFromNormalAndCoplanarPoint(_normal, _point))
  }
  return planes
}

/**
 * True when every corner of `box` lies on the discarded side of at least one
 * clip plane. For a convex keep-interior (non-inverted) that means the box is
 * entirely outside the kept region.
 */
export function acTrBoxCompletelyOutsidePlanes(
  box: THREE.Box3,
  planes: THREE.Plane[]
): boolean {
  if (box.isEmpty() || planes.length === 0) return false
  const { min, max } = box
  for (const plane of planes) {
    let allOutside = true
    for (let ix = 0; ix < 2 && allOutside; ix++) {
      for (let iy = 0; iy < 2 && allOutside; iy++) {
        for (let iz = 0; iz < 2; iz++) {
          _corner.set(
            ix ? max.x : min.x,
            iy ? max.y : min.y,
            iz ? max.z : min.z
          )
          // Kept half-space is distance >= 0 (inward normals).
          if (plane.distanceToPoint(_corner) >= -1e-9) {
            allOutside = false
            break
          }
        }
      }
    }
    if (allOutside) return true
  }
  return false
}

/**
 * True when every corner of `box` lies on the discarded side of *every* clip
 * plane. For inverted XCLIP (outward normals) that means the box lies wholly
 * inside the discarded interior.
 */
export function acTrBoxCompletelyInsideAllPlanes(
  box: THREE.Box3,
  planes: THREE.Plane[]
): boolean {
  if (box.isEmpty() || planes.length === 0) return false
  const { min, max } = box
  for (const plane of planes) {
    for (let ix = 0; ix < 2; ix++) {
      for (let iy = 0; iy < 2; iy++) {
        for (let iz = 0; iz < 2; iz++) {
          _corner.set(
            ix ? max.x : min.x,
            iy ? max.y : min.y,
            iz ? max.z : min.z
          )
          if (plane.distanceToPoint(_corner) >= -1e-9) {
            return false
          }
        }
      }
    }
  }
  return true
}

/**
 * Ensures a material participates in local clipping. Built-in materials do
 * this automatically; {@link THREE.ShaderMaterial} needs `clipping: true` or
 * Three.js will not bind the clippingPlanes uniform (gradient fills).
 */
export function acTrEnableMaterialClipping(material: THREE.Material): void {
  const shader = material as THREE.ShaderMaterial
  if (shader.isShaderMaterial && !shader.clipping) {
    shader.clipping = true
  }
}

/**
 * Assigns world-space clipping planes onto a material (and enables shader
 * clipping when needed). Used by spatial-clip apply and by layer material
 * rebinds that would otherwise drop XCLIP planes.
 */
export function acTrAssignClippingPlanesToMaterial(
  material: THREE.Material,
  planes: THREE.Plane[],
  inverted = false
): void {
  acTrEnableMaterialClipping(material)
  material.clippingPlanes = planes
  material.clipIntersection = inverted
  material.clipShadows = true
  material.needsUpdate = true
}

/**
 * Clips a convex polygon against one plane, keeping the distance >= 0 side.
 */
function clipPolygonByPlane(
  polygon: THREE.Vector3[],
  plane: THREE.Plane
): THREE.Vector3[] {
  if (polygon.length === 0) return []
  const out: THREE.Vector3[] = []
  for (let i = 0; i < polygon.length; i++) {
    const current = polygon[i]
    const next = polygon[(i + 1) % polygon.length]
    const dCurrent = plane.distanceToPoint(current)
    const dNext = plane.distanceToPoint(next)
    const currentIn = dCurrent >= -1e-9
    const nextIn = dNext >= -1e-9
    if (currentIn) {
      out.push(current.clone())
    }
    if (currentIn !== nextIn) {
      const t = dCurrent / (dCurrent - dNext)
      out.push(
        new THREE.Vector3().lerpVectors(current, next, THREE.MathUtils.clamp(t, 0, 1))
      )
    }
  }
  return out
}

/**
 * Transforms world-space clip planes into the local space of `matrixWorld`.
 */
function localPlanesFromWorld(
  matrixWorld: THREE.Matrix4,
  worldPlanes: THREE.Plane[]
): THREE.Plane[] {
  _invMatrix.copy(matrixWorld).invert()
  _normalMatrix.getNormalMatrix(_invMatrix)
  return worldPlanes.map(plane =>
    plane.clone().applyMatrix4(_invMatrix, _normalMatrix)
  )
}

/**
 * Clips one line segment to the kept side of convex local planes.
 * Returns `null` when the segment is discarded.
 */
function clipSegmentByPlanes(
  a: THREE.Vector3,
  b: THREE.Vector3,
  planes: THREE.Plane[]
): [THREE.Vector3, THREE.Vector3] | null {
  _a.copy(a)
  _b.copy(b)
  for (const plane of planes) {
    const d1 = plane.distanceToPoint(_a)
    const d2 = plane.distanceToPoint(_b)
    const in1 = d1 >= -1e-9
    const in2 = d2 >= -1e-9
    if (in1 && in2) continue
    if (!in1 && !in2) return null
    const t = d1 / (d1 - d2)
    _c.lerpVectors(_a, _b, THREE.MathUtils.clamp(t, 0, 1))
    if (in1) {
      _b.copy(_c)
    } else {
      _a.copy(_c)
    }
  }
  return [_a.clone(), _b.clone()]
}

/**
 * Clips triangle mesh geometry to the kept side of convex world-space planes.
 * Returns a new non-indexed geometry, or `null` when nothing remains.
 *
 * Used for XCLIP'd solid fills / hatch meshes so clipping survives material
 * rebinds that strip `material.clippingPlanes`.
 */
export function acTrClipBufferGeometryByWorldPlanes(
  geometry: THREE.BufferGeometry,
  matrixWorld: THREE.Matrix4,
  worldPlanes: THREE.Plane[]
): THREE.BufferGeometry | null {
  if (worldPlanes.length === 0) return null
  const position = geometry.getAttribute('position')
  if (!position || position.itemSize < 2 || position.count < 3) {
    return null
  }

  const localPlanes = localPlanesFromWorld(matrixWorld, worldPlanes)

  const index = geometry.getIndex()
  const triCount = index ? index.count / 3 : Math.floor(position.count / 3)
  const outPositions: number[] = []

  for (let t = 0; t < triCount; t++) {
    let i0: number
    let i1: number
    let i2: number
    if (index) {
      i0 = index.getX(t * 3)
      i1 = index.getX(t * 3 + 1)
      i2 = index.getX(t * 3 + 2)
    } else {
      i0 = t * 3
      i1 = t * 3 + 1
      i2 = t * 3 + 2
    }
    _a.fromBufferAttribute(position, i0)
    _b.fromBufferAttribute(position, i1)
    _c.fromBufferAttribute(position, i2)
    if (position.itemSize < 3) {
      _a.z = 0
      _b.z = 0
      _c.z = 0
    }

    let poly: THREE.Vector3[] = [_a.clone(), _b.clone(), _c.clone()]
    for (const plane of localPlanes) {
      poly = clipPolygonByPlane(poly, plane)
      if (poly.length < 3) {
        poly = []
        break
      }
    }
    for (let i = 1; i < poly.length - 1; i++) {
      outPositions.push(
        poly[0].x,
        poly[0].y,
        poly[0].z,
        poly[i].x,
        poly[i].y,
        poly[i].z,
        poly[i + 1].x,
        poly[i + 1].y,
        poly[i + 1].z
      )
    }
  }

  if (outPositions.length < 9) {
    return null
  }

  const clipped = new THREE.BufferGeometry()
  clipped.setAttribute(
    'position',
    new THREE.Float32BufferAttribute(outPositions, 3)
  )
  clipped.computeBoundingBox()
  clipped.computeBoundingSphere()
  return clipped
}

/**
 * Clips `GL_LINES` / {@link THREE.LineSegments} position pairs to world planes.
 * Returns a new non-indexed geometry, or `null` when nothing remains.
 *
 * Compacted INSERT linework (hatch-looking strokes) is often one large
 * LineSegments whose AABB straddles the XCLIP box — GPU planes alone are lost
 * on style-cache rebinds, so the geometry itself must be truncated.
 */
export function acTrClipLinePositionsByWorldPlanes(
  geometry: THREE.BufferGeometry,
  matrixWorld: THREE.Matrix4,
  worldPlanes: THREE.Plane[]
): THREE.BufferGeometry | null {
  if (worldPlanes.length === 0) return null
  const position = geometry.getAttribute('position')
  if (!position || position.count < 2) return null

  const localPlanes = localPlanesFromWorld(matrixWorld, worldPlanes)
  const index = geometry.getIndex()
  const segCount = index
    ? Math.floor(index.count / 2)
    : Math.floor(position.count / 2)
  const outPositions: number[] = []

  for (let s = 0; s < segCount; s++) {
    let i0: number
    let i1: number
    if (index) {
      i0 = index.getX(s * 2)
      i1 = index.getX(s * 2 + 1)
    } else {
      i0 = s * 2
      i1 = s * 2 + 1
    }
    _a.fromBufferAttribute(position, i0)
    _b.fromBufferAttribute(position, i1)
    if (position.itemSize < 3) {
      _a.z = 0
      _b.z = 0
    }
    const clipped = clipSegmentByPlanes(_a, _b, localPlanes)
    if (!clipped) continue
    outPositions.push(
      clipped[0].x,
      clipped[0].y,
      clipped[0].z,
      clipped[1].x,
      clipped[1].y,
      clipped[1].z
    )
  }

  if (outPositions.length < 6) return null

  const next = new THREE.BufferGeometry()
  next.setAttribute(
    'position',
    new THREE.Float32BufferAttribute(outPositions, 3)
  )
  next.computeBoundingBox()
  next.computeBoundingSphere()
  return next
}

/**
 * Clips {@link LineSegmentsGeometry} instanceStart/End pairs to world planes.
 * Returns a new geometry, or `null` when nothing remains.
 */
export function acTrClipLineSegments2ByWorldPlanes(
  geometry: THREE.BufferGeometry,
  matrixWorld: THREE.Matrix4,
  worldPlanes: THREE.Plane[]
): LineSegmentsGeometry | null {
  if (worldPlanes.length === 0) return null
  const instanceStart = geometry.getAttribute('instanceStart')
  const instanceEnd = geometry.getAttribute('instanceEnd')
  if (!instanceStart || !instanceEnd || instanceStart.count < 1) {
    return null
  }

  const localPlanes = localPlanesFromWorld(matrixWorld, worldPlanes)
  const outPositions: number[] = []
  for (let i = 0; i < instanceStart.count; i++) {
    _a.fromBufferAttribute(instanceStart, i)
    _b.fromBufferAttribute(instanceEnd, i)
    const clipped = clipSegmentByPlanes(_a, _b, localPlanes)
    if (!clipped) continue
    outPositions.push(
      clipped[0].x,
      clipped[0].y,
      clipped[0].z,
      clipped[1].x,
      clipped[1].y,
      clipped[1].z
    )
  }
  if (outPositions.length < 6) return null

  const next = new LineSegmentsGeometry()
  next.setPositions(outPositions)
  next.computeBoundingBox()
  next.computeBoundingSphere()
  return next
}

function replaceDrawableGeometry(
  mesh: THREE.Mesh,
  next: THREE.BufferGeometry | null
): void {
  if (!next) {
    mesh.visible = false
    return
  }
  const drawable = getSceneDrawableUserData(mesh)
  const previous = mesh.geometry as THREE.BufferGeometry
  mesh.geometry = next
  // Never dispose a cache-template buffer — other INSERT instances alias it.
  if (!drawable.sharesTemplateGeometry && previous && previous !== next) {
    previous.dispose()
  }
  drawable.sharesTemplateGeometry = false
}

/**
 * Maps block-local clip points through `root.matrixWorld` into WCS, then:
 * - hides leaves whose world AABB lies entirely outside the clip
 * - CPU-clips triangle meshes and line geometries to the boundary (survives
 *   style-cache material rebinds that drop `clippingPlanes`)
 * - assigns GPU {@link THREE.Material.clippingPlanes} as a second line of defence
 */
export function acTrApplySpatialClipToObject(
  root: THREE.Object3D,
  clip: AcTrSpatialClipUserData
): void {
  root.updateMatrixWorld(true)
  const worldPoints = clip.points.map(p => {
    const v = new THREE.Vector3(p.x, p.y, p.z ?? 0)
    v.applyMatrix4(root.matrixWorld)
    return { x: v.x, y: v.y, z: v.z }
  })
  const planes = acTrPlanesFromClipPolygon(worldPoints, !!clip.inverted)
  if (planes.length === 0) return

  // Invert keeps the exterior: outward normals + clipIntersection so the
  // discarded region is the intersection of the inside half-spaces.
  const inverted = !!clip.inverted

  // Stash world planes on the clip root so layer material rebinds can restore
  // clippingPlanes after swapping style-cache materials onto unbatched leaves.
  ;(
    root.userData as {
      spatialClipWorldPlanes?: THREE.Plane[]
      spatialClipInverted?: boolean
    }
  ).spatialClipWorldPlanes = planes
  ;(
    root.userData as { spatialClipInverted?: boolean }
  ).spatialClipInverted = inverted

  root.traverse(node => {
    if (!('material' in node) || !(node as THREE.Mesh).material) return
    const mesh = node as THREE.Mesh
    const geometry = mesh.geometry as THREE.BufferGeometry | undefined

    if (geometry) {
      if (!geometry.boundingBox) {
        geometry.computeBoundingBox()
      }
      if (geometry.boundingBox && !geometry.boundingBox.isEmpty()) {
        _box.copy(geometry.boundingBox).applyMatrix4(mesh.matrixWorld)
        const discard =
          inverted
            ? acTrBoxCompletelyInsideAllPlanes(_box, planes)
            : acTrBoxCompletelyOutsidePlanes(_box, planes)
        if (discard) {
          mesh.visible = false
          return
        }
      }
    }

    // CPU geometry truncation is for the non-inverted keep-interior case.
    // Invert relies on GPU clipIntersection; complement truncation would need
    // multi-piece CSG and is not applied here (HTML exporters that ignore
    // material.clippingPlanes may still show straddling leaves).
    if (geometry && !inverted) {
      // Prefer geometry shape over duck-type flags — LineSegments2 extends Mesh
      // and also carries a `position` template used for fat-line quads; clipping
      // those quads as triangles yields an empty mesh and hides the stroke.
      const hasInstanceSegments =
        !!geometry.getAttribute('instanceStart') &&
        !!geometry.getAttribute('instanceEnd')
      const isLineSegments2 =
        hasInstanceSegments ||
        (mesh as unknown as { isLineSegments2?: boolean }).isLineSegments2 ===
          true
      const isLineSegments =
        !isLineSegments2 &&
        (mesh as unknown as { isLineSegments?: boolean }).isLineSegments ===
          true
      const isTriangleMesh =
        (mesh as THREE.Mesh).isMesh === true &&
        !isLineSegments2 &&
        !isLineSegments

      if (isLineSegments2) {
        const clipped = acTrClipLineSegments2ByWorldPlanes(
          geometry,
          mesh.matrixWorld,
          planes
        )
        replaceDrawableGeometry(mesh, clipped)
        if (!mesh.visible) return
      } else if (isLineSegments) {
        // Compacted hatch-looking strokes are usually one large LineSegments.
        const clipped = acTrClipLinePositionsByWorldPlanes(
          geometry,
          mesh.matrixWorld,
          planes
        )
        replaceDrawableGeometry(mesh, clipped)
        if (!mesh.visible) return
      } else if (isTriangleMesh) {
        // SOLID fills / HATCH / MPOLYGON triangle meshes.
        const clipped = acTrClipBufferGeometryByWorldPlanes(
          geometry,
          mesh.matrixWorld,
          planes
        )
        replaceDrawableGeometry(mesh, clipped)
        if (!mesh.visible) return
      }
    }

    const material = mesh.material as THREE.Material | THREE.Material[]
    const cloned = AcTrMaterialUtil.cloneMaterial(material)
    const list = Array.isArray(cloned) ? cloned : [cloned]
    for (const mat of list) {
      acTrAssignClippingPlanesToMaterial(mat, planes, inverted)
    }
    mesh.material = cloned
    // CPU line clip drops lineDistance; re-arm so ByLayer dash patterns
    // (DASHDOT etc.) keep their cadence inside the XCLIP boundary.
    if (
      (mesh as unknown as { isLineSegments?: boolean }).isLineSegments ===
        true ||
      (mesh as unknown as { isLineSegments2?: boolean }).isLineSegments2 ===
        true
    ) {
      AcTrBufferGeometryUtil.ensureLineDistance(
        mesh.geometry as THREE.BufferGeometry,
        cloned
      )
      const line2 = mesh as unknown as {
        isLineSegments2?: boolean
        computeLineDistances?: () => void
      }
      if (
        line2.isLineSegments2 === true &&
        list.some(m => (m as { dashed?: boolean }).dashed === true) &&
        typeof line2.computeLineDistances === 'function'
      ) {
        line2.computeLineDistances()
      }
    }
    // Remember planes on the leaf so a later styleMaterialId rebind can
    // re-apply them onto the replacement material.
    ;(
      mesh.userData as {
        spatialClipWorldPlanes?: THREE.Plane[]
        spatialClipInverted?: boolean
      }
    ).spatialClipWorldPlanes = planes
    ;(
      mesh.userData as { spatialClipInverted?: boolean }
    ).spatialClipInverted = inverted
  })
}

/**
 * True when `root` or any descendant carries `userData.spatialClip`.
 */
export function acTrEntityHasSpatialClip(root: THREE.Object3D): boolean {
  let found = false
  root.traverse(node => {
    if (found) return
    if ((node.userData as { spatialClip?: unknown }).spatialClip) {
      found = true
    }
  })
  return found
}

/**
 * Applies every `userData.spatialClip` found under `root`, mapping each clip's
 * block-local points through that node's `matrixWorld`.
 */
export function acTrApplyAllSpatialClipsInWorldSpace(root: THREE.Object3D): void {
  root.updateMatrixWorld(true)
  const targets: Array<{ node: THREE.Object3D; clip: AcTrSpatialClipUserData }> =
    []
  root.traverse(node => {
    const clip = (node.userData as { spatialClip?: AcTrSpatialClipUserData })
      .spatialClip
    if (clip?.points?.length) {
      targets.push({ node, clip })
    }
  })
  for (const { node, clip } of targets) {
    acTrApplySpatialClipToObject(node, clip)
  }
}
