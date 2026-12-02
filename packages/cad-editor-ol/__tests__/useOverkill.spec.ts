import {
  AcDbCircle,
  AcDbDatabase,
  AcDbEntity,
  AcDbLine,
  AcDbPolyline,
  AcDbRay,
  AcGePoint2d,
  AcGePoint3d
} from '@mlightcad/data-model'

import { findDuplicateIds } from '../src/composable/useOverkill'

// Pull the real shape fingerprint from its leaf module; importing the
// cad-simple-viewer barrel would drag in the heavy renderer runtime graph.
jest.mock('@mlightcad/cad-simple-viewer', () =>
  jest.requireActual('../../cad-simple-viewer/src/smartBlock/AcEdShapeFeatures')
)

const p = (x: number, y: number) => new AcGePoint3d(x, y, 0)

function line(id: string, x1: number, y1: number, x2: number, y2: number) {
  const entity = new AcDbLine(p(x1, y1), p(x2, y2))
  entity.objectId = id
  entity.layer = '0'
  return entity
}

function circle(id: string, x: number, y: number, radius: number) {
  const entity = new AcDbCircle(p(x, y), radius)
  entity.objectId = id
  entity.layer = '0'
  return entity
}

function polyline(id: string, points: [number, number][]) {
  const entity = new AcDbPolyline()
  points.forEach(([x, y], index) =>
    entity.addVertexAt(index, new AcGePoint2d(x, y))
  )
  entity.objectId = id
  entity.layer = '0'
  return entity
}

/** Database stand-in resolving ids through a fixed entity map. */
function makeDb(entities: AcDbEntity[]) {
  const byId = new Map(entities.map(entity => [entity.objectId, entity]))
  return {
    tables: {
      blockTable: {
        getEntityById: (id: string) => byId.get(id)
      }
    }
  } as unknown as AcDbDatabase
}

describe('findDuplicateIds', () => {
  it('keeps the first of each duplicate group, in input order', () => {
    const db = makeDb([
      line('a', 0, 0, 10, 0),
      line('b', 0, 0, 10, 0),
      line('c', 0, 0, 10, 0)
    ])
    expect(findDuplicateIds(db, ['a', 'b', 'c'])).toEqual(['b', 'c'])
  })

  it('matches reversed lines (point order does not matter)', () => {
    const db = makeDb([line('a', 0, 0, 10, 0), line('b', 10, 0, 0, 0)])
    expect(findDuplicateIds(db, ['a', 'b'])).toEqual(['b'])
  })

  it('never matches entities on different layers', () => {
    const other = line('b', 0, 0, 10, 0)
    other.layer = 'OTHER'
    const db = makeDb([line('a', 0, 0, 10, 0), other])
    expect(findDuplicateIds(db, ['a', 'b'])).toEqual([])
  })

  it('does not match circles with different radii', () => {
    const db = makeDb([circle('a', 0, 0, 5), circle('b', 0, 0, 6)])
    expect(findDuplicateIds(db, ['a', 'b'])).toEqual([])
  })

  it('matches coincident circles and reports the later one', () => {
    const db = makeDb([circle('a', 3, 4, 5), circle('b', 3, 4, 5)])
    expect(findDuplicateIds(db, ['a', 'b'])).toEqual(['b'])
  })

  it('honors the numeric tolerance', () => {
    const db = makeDb([line('a', 0, 0, 10, 0), line('b', 0, 0.5, 10, 0.5)])
    expect(findDuplicateIds(db, ['a', 'b'], 1)).toEqual(['b'])
    expect(findDuplicateIds(db, ['a', 'b'], 0.1)).toEqual([])
  })

  it('matches polylines split into different vertex counts', () => {
    const db = makeDb([
      polyline('a', [
        [0, 0],
        [10, 0]
      ]),
      polyline('b', [
        [0, 0],
        [5, 0],
        [10, 0]
      ])
    ])
    expect(findDuplicateIds(db, ['a', 'b'])).toEqual(['b'])
  })

  it('skips ids that no longer resolve (erased entities)', () => {
    // Erasing removes an entity from the handle registry, so a real
    // getEntityById returns undefined for it; mirror that by omitting it.
    const db = makeDb([line('a', 0, 0, 10, 0)])
    expect(findDuplicateIds(db, ['a', 'b'])).toEqual([])
  })

  it('never reports unsupported entity types', () => {
    const ray1 = new AcDbRay()
    ray1.objectId = 'a'
    const ray2 = new AcDbRay()
    ray2.objectId = 'b'
    const db = makeDb([ray1, ray2])
    expect(findDuplicateIds(db, ['a', 'b'])).toEqual([])
  })

  it('ignores unknown ids and non-positive tolerances fall back to default', () => {
    const db = makeDb([line('a', 0, 0, 10, 0), line('b', 0, 0, 10, 0)])
    expect(findDuplicateIds(db, ['missing', 'a', 'b'])).toEqual(['b'])
    expect(findDuplicateIds(db, ['a', 'b'], 0)).toEqual(['b'])
  })
})