jest.mock('../src/app/AcApDocManager', () => ({
  AcApDocManager: {
    instance: {
      editor: {
        showMessage: jest.fn()
      }
    }
  }
}))

jest.mock('../src/editor/command/AcEdCommand', () => {
  class AcEdCommand {
    mode: unknown
  }
  return { AcEdCommand }
})

jest.mock('../src/editor/view/AcEdOpenMode', () => ({
  AcEdOpenMode: { Write: 'Write' }
}))

jest.mock('../src/i18n', () => ({
  AcApI18n: {
    t: (key: string) => key,
    sysCmdPrompt: (key: string) => key
  }
}))

import {
  AcDbPolyline,
  AcDbRasterImage,
  AcDbWipeout,
  AcGePoint2d,
  AcGePoint3d
} from '@mlightcad/data-model'

import {
  acapClipEnsureClosedPolygon,
  acapClipIsClipableRasterImage,
  acapClipPolygonVerticesInImageSpace,
  acapClipRectangleVerticesInImageSpace,
  acapClipVerticesFromPolyline,
  acapClipWcsToImageNormalized
} from '../src/command/block/AcApClipCmd'

describe('AcApClipCmd helpers', () => {
  it('accepts raster images but rejects wipeouts as clip targets', () => {
    expect(acapClipIsClipableRasterImage(new AcDbRasterImage())).toBe(true)
    expect(acapClipIsClipableRasterImage(new AcDbWipeout())).toBe(false)
    expect(acapClipIsClipableRasterImage({})).toBe(false)
  })

  function makeImage(opts?: {
    position?: AcGePoint3d
    width?: number
    height?: number
    rotation?: number
  }) {
    const image = new AcDbRasterImage()
    image.position = opts?.position ?? new AcGePoint3d(10, 20, 0)
    image.width = opts?.width ?? 100
    image.height = opts?.height ?? 50
    image.rotation = opts?.rotation ?? 0
    return image
  }

  it('maps WCS points into normalized image UV space', () => {
    const image = makeImage()
    expect(acapClipWcsToImageNormalized(image, { x: 10, y: 20, z: 0 })).toEqual(
      new AcGePoint2d(0, 0)
    )
    expect(
      acapClipWcsToImageNormalized(image, { x: 110, y: 70, z: 0 })
    ).toEqual(new AcGePoint2d(1, 1))
    expect(
      acapClipWcsToImageNormalized(image, { x: 60, y: 45, z: 0 })
    ).toEqual(new AcGePoint2d(0.5, 0.5))
  })

  it('accounts for image rotation when mapping WCS to UV', () => {
    const image = makeImage({ rotation: Math.PI / 2 })
    // Local +U is world +Y, local +V is world -X.
    const uv = acapClipWcsToImageNormalized(image, { x: 10, y: 120, z: 0 })
    expect(uv?.x).toBeCloseTo(1)
    expect(uv?.y).toBeCloseTo(0)
  })

  it('builds a closed UV rectangle from opposite WCS corners', () => {
    const image = makeImage()
    const verts = acapClipRectangleVerticesInImageSpace(
      image,
      { x: 30, y: 30, z: 0 },
      { x: 80, y: 50, z: 0 }
    )
    expect(verts).toHaveLength(5)
    expect(verts?.[0]).toEqual(new AcGePoint2d(0.2, 0.2))
    expect(verts?.[1]).toEqual(new AcGePoint2d(0.7, 0.2))
    expect(verts?.[2]).toEqual(new AcGePoint2d(0.7, 0.6))
    expect(verts?.[3]).toEqual(new AcGePoint2d(0.2, 0.6))
    expect(verts?.[4]).toEqual(new AcGePoint2d(0.2, 0.2))
  })

  it('rejects a zero-area rectangle in image space', () => {
    const image = makeImage()
    expect(
      acapClipRectangleVerticesInImageSpace(
        image,
        { x: 30, y: 20, z: 0 },
        { x: 30, y: 50, z: 0 }
      )
    ).toBeUndefined()
  })

  it('converts a WCS polygon into a closed UV clip boundary', () => {
    const image = makeImage()
    const verts = acapClipPolygonVerticesInImageSpace(image, [
      { x: 10, y: 20, z: 0 },
      { x: 60, y: 20, z: 0 },
      { x: 60, y: 45, z: 0 }
    ])
    expect(verts).toHaveLength(4)
    expect(verts?.[0]).toEqual(new AcGePoint2d(0, 0))
    expect(verts?.[2]).toEqual(new AcGePoint2d(0.5, 0.5))
    expect(verts?.[3]).toEqual(new AcGePoint2d(0, 0))
  })

  it('closes polygons and rejects fewer than three unique vertices', () => {
    expect(
      acapClipEnsureClosedPolygon([
        new AcGePoint2d(0, 0),
        new AcGePoint2d(1, 0)
      ])
    ).toBeUndefined()

    const closed = acapClipEnsureClosedPolygon([
      new AcGePoint2d(0, 0),
      new AcGePoint2d(1, 0),
      new AcGePoint2d(1, 1)
    ])
    expect(closed).toHaveLength(4)
    expect(closed?.[3]).toEqual(new AcGePoint2d(0, 0))
  })

  it('extracts open or closed straight polyline vertices for image clip', () => {
    const open = new AcDbPolyline()
    open.addVertexAt(0, new AcGePoint2d(0, 0))
    open.addVertexAt(1, new AcGePoint2d(1, 0))
    open.addVertexAt(2, new AcGePoint2d(1, 1))
    expect(acapClipVerticesFromPolyline(open)).toHaveLength(3)

    const closed = new AcDbPolyline()
    closed.addVertexAt(0, new AcGePoint2d(0, 0))
    closed.addVertexAt(1, new AcGePoint2d(1, 0))
    closed.addVertexAt(2, new AcGePoint2d(1, 1))
    closed.closed = true
    expect(acapClipVerticesFromPolyline(closed)).toHaveLength(3)
  })

  it('rejects polylines with bulges or fewer than three vertices', () => {
    const short = new AcDbPolyline()
    short.addVertexAt(0, new AcGePoint2d(0, 0))
    short.addVertexAt(1, new AcGePoint2d(1, 0))
    expect(acapClipVerticesFromPolyline(short)).toBeUndefined()

    const arc = new AcDbPolyline()
    arc.addVertexAt(0, new AcGePoint2d(0, 0), 0.5)
    arc.addVertexAt(1, new AcGePoint2d(1, 0))
    arc.addVertexAt(2, new AcGePoint2d(1, 1))
    expect(acapClipVerticesFromPolyline(arc)).toBeUndefined()
  })
})
