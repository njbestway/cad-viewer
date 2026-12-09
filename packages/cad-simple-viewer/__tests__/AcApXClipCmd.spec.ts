jest.mock('../src/app', () => ({
  AcApDocManager: {
    instance: {
      editor: {
        showMessage: jest.fn()
      }
    }
  }
}))

jest.mock('../src/editor', () => {
  class AcEdCommand {
    mode: unknown
  }
  return {
    AcEdCommand,
    AcEdOpenMode: { Write: 'Write' }
  }
})

jest.mock('../src/i18n', () => ({
  AcApI18n: {
    t: (key: string) => key,
    sysCmdPrompt: (key: string) => key
  }
}))

import {
  AcDbBlockTableRecord,
  AcDbPolyline,
  AcGeMatrix3d,
  AcGePoint2d,
  AcGeVector3d
} from '@mlightcad/data-model'

import {
  acapXClipFullInsertTransform,
  acapXClipRectangleVertices,
  acapXClipResolveOwnerSpace,
  acapXClipVerticesFromPolyline
} from '../src/command/block/AcApXClipCmd'

describe('AcApXClipCmd helpers', () => {
  it('builds a normalized 2-point rectangle from opposite corners', () => {
    const verts = acapXClipRectangleVertices(
      { x: 10, y: 5, z: 0 },
      { x: 0, y: 0, z: 0 }
    )
    expect(verts).toEqual([new AcGePoint2d(0, 0), new AcGePoint2d(10, 5)])
  })

  it('rejects a zero-area rectangle', () => {
    expect(
      acapXClipRectangleVertices({ x: 1, y: 2, z: 0 }, { x: 1, y: 5, z: 0 })
    ).toBeUndefined()
    expect(
      acapXClipRectangleVertices({ x: 0, y: 3, z: 0 }, { x: 4, y: 3, z: 0 })
    ).toBeUndefined()
  })

  it('extracts closed straight polyline vertices in WCS', () => {
    const pline = new AcDbPolyline()
    pline.addVertexAt(0, new AcGePoint2d(1, 2))
    pline.addVertexAt(1, new AcGePoint2d(3, 2))
    pline.addVertexAt(2, new AcGePoint2d(3, 4))
    pline.closed = true
    const verts = acapXClipVerticesFromPolyline(pline)
    expect(verts).toHaveLength(3)
    expect(verts?.[0]).toEqual(new AcGePoint2d(1, 2))
    expect(verts?.[2]).toEqual(new AcGePoint2d(3, 4))
  })

  it('rejects open polylines and polylines with fewer than three vertices', () => {
    const open = new AcDbPolyline()
    open.addVertexAt(0, new AcGePoint2d(0, 0))
    open.addVertexAt(1, new AcGePoint2d(1, 0))
    open.addVertexAt(2, new AcGePoint2d(1, 1))
    expect(acapXClipVerticesFromPolyline(open)).toBeUndefined()

    const two = new AcDbPolyline()
    two.addVertexAt(0, new AcGePoint2d(0, 0))
    two.addVertexAt(1, new AcGePoint2d(1, 0))
    two.closed = true
    expect(acapXClipVerticesFromPolyline(two)).toBeUndefined()
  })

  it('rejects polylines with arc bulges', () => {
    const pline = new AcDbPolyline()
    pline.addVertexAt(0, new AcGePoint2d(0, 0), 0.5)
    pline.addVertexAt(1, new AcGePoint2d(10, 0))
    pline.addVertexAt(2, new AcGePoint2d(10, 10))
    pline.closed = true
    expect(acapXClipVerticesFromPolyline(pline)).toBeUndefined()
  })

  it('resolves owner space to the matching BTR or model space', () => {
    const modelSpace = { objectId: 'model' } as AcDbBlockTableRecord
    const paper = { objectId: 'paper' } as AcDbBlockTableRecord
    const blockTable = {
      modelSpace,
      getIdAt: (id: string) => (id === 'paper' ? paper : undefined)
    }
    expect(acapXClipResolveOwnerSpace(blockTable, 'paper')).toBe(paper)
    expect(acapXClipResolveOwnerSpace(blockTable, 'missing')).toBe(modelSpace)
    expect(acapXClipResolveOwnerSpace(blockTable, undefined)).toBe(modelSpace)
  })

  it('builds a full insert transform that includes extrusion', () => {
    const ocsOnly = new AcGeMatrix3d().makeTranslation(10, 20, 0)
    const insert = {
      normal: new AcGeVector3d(0, 0, -1),
      blockTransform: ocsOnly
    }
    const full = acapXClipFullInsertTransform(insert as never)
    const expected = new AcGeMatrix3d().multiplyMatrices(
      new AcGeMatrix3d().setFromExtrusionDirection(insert.normal),
      ocsOnly
    )
    expect(full.elements).toEqual(expected.elements)
    expect(full.elements).not.toEqual(ocsOnly.elements)
  })
})
