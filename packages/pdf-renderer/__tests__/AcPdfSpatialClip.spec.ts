import { AcGeMatrix3d } from '@mlightcad/data-model'
import { PDFDocument } from 'pdf-lib'

import { AcPdfContentWriter } from '../src/pdf/AcPdfContentWriter'
import { AcPdfEntity } from '../src/renderer/AcPdfEntity'

describe('AcPdfEntity spatialClip (XCLIP)', () => {
  it('installs a polygonal clip from userData.spatialClip before painting children', () => {
    const insert = new AcPdfEntity()
    insert.entityType = 'INSERT'
    insert.insertName = 'CLIPPED'
    insert.applyMatrix(new AcGeMatrix3d().makeTranslation(100, 200, 0))
    insert.userData = {
      spatialClip: {
        points: [
          { x: 0, y: 0, z: 0 },
          { x: 10, y: 0, z: 0 },
          { x: 10, y: 5, z: 0 },
          { x: 0, y: 5, z: 0 }
        ],
        displayBoundary: true
      }
    }

    const child = new AcPdfEntity()
    child.addOp({
      kind: 'stroke',
      points: [
        { x: -50, y: 0 },
        { x: 50, y: 0 }
      ],
      style: { rgb: { r: 0, g: 0, b: 0 }, opacity: 1, lineWidth: 0 }
    })
    insert.addChild(child)

    const writer = {
      beginOcg: jest.fn(),
      endMarked: jest.fn(),
      beginEntity: jest.fn(),
      beginActualText: jest.fn(),
      save: jest.fn(),
      restore: jest.fn(),
      clipRect: jest.fn(),
      clipPolygon: jest.fn(),
      drawOps: jest.fn()
    }
    const childPaint = jest.spyOn(child, 'paint')

    insert.paint({ writer: writer as never })

    expect(writer.save).toHaveBeenCalledTimes(1)
    expect(writer.clipPolygon).toHaveBeenCalledTimes(1)
    const [points, options] = writer.clipPolygon.mock.calls[0]
    // Block-local clip mapped through INSERT translation.
    expect(points).toEqual([
      { x: 100, y: 200 },
      { x: 110, y: 200 },
      { x: 110, y: 205 },
      { x: 100, y: 205 }
    ])
    expect(options).toEqual({ inverted: false })
    expect(childPaint).toHaveBeenCalledTimes(1)
    expect(writer.restore).toHaveBeenCalledTimes(1)
  })

  it('passes inverted flag through to clipPolygon', () => {
    const insert = new AcPdfEntity()
    insert.entityType = 'INSERT'
    insert.userData = {
      spatialClip: {
        points: [
          { x: 0, y: 0 },
          { x: 1, y: 0 },
          { x: 1, y: 1 },
          { x: 0, y: 1 }
        ],
        inverted: true
      }
    }
    const writer = {
      beginOcg: jest.fn(),
      endMarked: jest.fn(),
      beginEntity: jest.fn(),
      beginActualText: jest.fn(),
      save: jest.fn(),
      restore: jest.fn(),
      clipRect: jest.fn(),
      clipPolygon: jest.fn(),
      drawOps: jest.fn()
    }

    insert.paint({ writer: writer as never })

    expect(writer.clipPolygon).toHaveBeenCalledWith(
      expect.any(Array),
      expect.objectContaining({ inverted: true })
    )
  })
})

describe('AcPdfContentWriter.clipPolygon', () => {
  it('emits a nonzero winding clip path', async () => {
    const doc = await PDFDocument.create()
    const page = doc.addPage([100, 100])
    const writer = new AcPdfContentWriter(page, doc)
    writer.save()
    writer.clipPolygon([
      { x: 0, y: 0 },
      { x: 10, y: 0 },
      { x: 10, y: 5 },
      { x: 0, y: 5 }
    ])
    writer.restore()
    writer.flushToPage(page)

    const bytes = await doc.save()
    const text = Buffer.from(bytes).toString('latin1')
    expect(text).toMatch(/0 0 m 10 0 l 10 5 l 0 5 l h W n/)
  })

  it('emits even-odd outer+hole for inverted clips', async () => {
    const doc = await PDFDocument.create()
    const page = doc.addPage([100, 100])
    const writer = new AcPdfContentWriter(page, doc)
    writer.clipPolygon(
      [
        { x: 0, y: 0 },
        { x: 10, y: 0 },
        { x: 10, y: 5 },
        { x: 0, y: 5 }
      ],
      { inverted: true }
    )
    writer.flushToPage(page)

    const bytes = await doc.save()
    const text = Buffer.from(bytes).toString('latin1')
    expect(text).toMatch(/W\* n/)
    expect(text).toMatch(/1e\+08|100000000/)
  })
})
