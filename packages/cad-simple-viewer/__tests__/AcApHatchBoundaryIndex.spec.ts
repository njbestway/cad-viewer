jest.mock('../src/app', () => ({
  AcApDocManager: {
    instance: {
      editor: {
        getDouble: jest.fn(),
        getEntity: jest.fn(),
        getKeywords: jest.fn(),
        getPoint: jest.fn(),
        getSelection: jest.fn(),
        getString: jest.fn()
      }
    }
  }
}))

jest.mock('../src/editor', () => {
  class AcEdCommand {
    mode: unknown
    protected showMessage() {}
  }

  class MockKeywordCollection {
    add() {
      return this
    }
  }

  class PromptOptions {
    allowNone = false
    keywords = new MockKeywordCollection()
    jig: unknown
    constructor(readonly message: string) {}
  }

  return {
    AcEdCommand,
    AcEdOpenMode: { Write: 'Write' },
    AcEdPromptDoubleOptions: PromptOptions,
    AcEdPromptEntityOptions: PromptOptions,
    AcEdPromptKeywordOptions: PromptOptions,
    AcEdPromptPointOptions: PromptOptions,
    AcEdPromptSelectionOptions: PromptOptions,
    AcEdPromptStringOptions: PromptOptions,
    AcEdPromptStatus: {
      OK: 'OK',
      Keyword: 'Keyword',
      Cancel: 'Cancel',
      None: 'None'
    }
  }
})

jest.mock('../src/i18n', () => ({
  AcApI18n: {
    t: (key: string) => key
  }
}))

import {
  AcDbDatabase,
  AcDbHatchStyle,
  AcDbPolyline,
  AcGeLoop2d,
  AcGePoint2d,
  HATCH_PATTERN_SOLID
} from '@mlightcad/data-model'

import {
  AcApHatchCmd,
  type HatchSettings
} from '../src/command/draw/AcApHatchCmd'
import { AcApHatchBoundaryIndex } from '../src/command/draw/AcApHatchBoundaryIndex'

function addRect(
  db: AcDbDatabase,
  minX: number,
  minY: number,
  maxX: number,
  maxY: number
) {
  const pl = new AcDbPolyline()
  pl.closed = true
  pl.addVertexAt(0, new AcGePoint2d(minX, minY), 0)
  pl.addVertexAt(1, new AcGePoint2d(maxX, minY), 0)
  pl.addVertexAt(2, new AcGePoint2d(maxX, maxY), 0)
  pl.addVertexAt(3, new AcGePoint2d(minX, maxY), 0)
  db.tables.blockTable.modelSpace.appendEntity(pl)
  return pl
}

const settings = (overrides: Partial<HatchSettings> = {}): HatchSettings => ({
  patternName: HATCH_PATTERN_SOLID,
  patternScale: 1,
  patternAngleDeg: 0,
  style: AcDbHatchStyle.Normal,
  islandDetectionEnabled: true,
  associative: true,
  ...overrides
})

type NearbyResolution =
  | { status: 'found'; loops: AcGeLoop2d[] }
  | { status: 'none' }
  | { status: 'tooComplex' }
  | { status: 'innerUnresolved' }

class TestHatchCmd extends AcApHatchCmd {
  constructor(private readonly testSettings: HatchSettings) {
    super()
  }

  protected override get settings() {
    return this.testSettings
  }

  resolveNearby(
    context: { doc: { database: AcDbDatabase } },
    point: { x: number; y: number },
    options: { forPreview?: boolean; maxEdges?: number } = {}
  ): NearbyResolution {
    return this.resolveLoopsNearby(
      context as never,
      point,
      options
    ) as NearbyResolution
  }
}

const createContext = (db = new AcDbDatabase()) => ({
  doc: { database: db }
})

describe('AcApHatchBoundaryIndex', () => {
  test('indexes only hatchable entities', () => {
    const db = new AcDbDatabase()
    addRect(db, 0, 0, 10, 10)
    addRect(db, 1000, 1000, 1010, 1010)

    const index = AcApHatchBoundaryIndex.build(
      db.tables.blockTable.modelSpace
    )

    expect(index.entityCount).toBe(2)
    expect(index.cellKeyOf({ x: 5, y: 5 })).not.toBe(
      index.cellKeyOf({ x: 1005, y: 1005 })
    )
  })

  test('first expansion batch stays local to the seed cell', () => {
    const db = new AcDbDatabase()
    addRect(db, 0, 0, 10, 10)
    // Far-away room islands must not enter the first ring.
    for (let i = 0; i < 500; i++) {
      addRect(db, 10000 + i * 20, 0, 10010 + i * 20, 10)
    }

    const index = AcApHatchBoundaryIndex.build(
      db.tables.blockTable.modelSpace
    )
    expect(index.entityCount).toBe(501)

    let firstBatchEdges = 0
    for (const batch of index.expansionsFrom({ x: 5, y: 5 })) {
      for (const entityIndex of batch) {
        firstBatchEdges += index.edgesOf(entityIndex).length
      }
      break
    }

    // The local room is a closed four-segment polyline.
    expect(firstBatchEdges).toBe(4)
  })

  test('tells an unscannable box apart from an empty one', () => {
    const db = new AcDbDatabase()
    addRect(db, 0, 0, 100, 100)
    addRect(db, 20, 20, 40, 40)

    const index = AcApHatchBoundaryIndex.build(
      db.tables.blockTable.modelSpace
    )
    const room = { minX: 20, minY: 20, maxX: 40, maxY: 40 }

    // Both reports return the same value for an empty scan, so the command
    // could not tell "nothing inside" from "gave up".
    expect(index.boxScanFits(room)).toBe(true)
    expect(index.entitiesInBox(room)).not.toHaveLength(0)

    // Same box, budget too small: the scan is skipped and reports emptiness.
    expect(index.boxScanFits(room, 4)).toBe(false)
    expect(index.entitiesInBox(room, 4)).toHaveLength(0)
  })
})

describe('AcApHatchCmd.resolveLoopsNearby', () => {
  test('resolves a pick point without solving the whole drawing', () => {
    const db = new AcDbDatabase()
    addRect(db, 0, 0, 10, 10)
    for (let i = 0; i < 400; i++) {
      addRect(db, 5000 + i * 20, 0, 5010 + i * 20, 10)
    }
    const context = createContext(db)
    const cmd = new TestHatchCmd(settings())

    const startedAt = performance.now()
    const resolution = cmd.resolveNearby(context, { x: 5, y: 5 })
    const elapsed = performance.now() - startedAt

    expect(resolution.status).toBe('found')
    if (resolution.status === 'found') {
      expect(resolution.loops).toHaveLength(1)
    }
    // Guard rail: the local solve must not degrade into a whole-drawing
    // O(E²) pass (which needs minutes at this entity count).
    expect(elapsed).toBeLessThan(1000)
  })

  test('returns none when the seed is outside every region', () => {
    const db = new AcDbDatabase()
    addRect(db, 0, 0, 10, 10)
    const cmd = new TestHatchCmd(settings())

    const resolution = cmd.resolveNearby(createContext(db), { x: -500, y: -500 })

    expect(resolution.status).toBe('none')
  })

  test('reports tooComplex when the edge budget is exceeded', () => {
    const db = new AcDbDatabase()
    addRect(db, 0, 0, 10, 10)
    const cmd = new TestHatchCmd(settings())

    const resolution = cmd.resolveNearby(createContext(db), { x: 5, y: 5 }, { maxEdges: 2 })

    expect(resolution.status).toBe('tooComplex')
  })

  test('keeps nested islands inside the picked area', () => {
    const db = new AcDbDatabase()
    addRect(db, 0, 0, 100, 100)
    addRect(db, 20, 20, 40, 40)
    const cmd = new TestHatchCmd(settings())

    const outer = cmd.resolveNearby(createContext(db), { x: 10, y: 10 })
    const inner = cmd.resolveNearby(createContext(db), { x: 30, y: 30 })

    expect(outer.status).toBe('found')
    expect(inner.status).toBe('found')
    if (outer.status === 'found') expect(outer.loops).toHaveLength(2)
    if (inner.status === 'found') expect(inner.loops).toHaveLength(1)
  })

  test('asks for object selection instead of hatching the outer contour', () => {
    const db = new AcDbDatabase()
    addRect(db, 0, 0, 100, 100)
    addRect(db, 20, 20, 40, 40)
    const cmd = new TestHatchCmd(settings())

    // Four edges close the outer contour; the island scan pushes the total
    // over the budget. Reporting the outer loop here would hatch the wrong
    // region when the seed actually sits in the inner one.
    const resolution = cmd.resolveNearby(createContext(db), { x: 10, y: 10 }, {
      maxEdges: 4
    })

    expect(resolution.status).toBe('tooComplex')
  })

  test('reuses the cached resolution for hover previews in one cell', () => {
    const db = new AcDbDatabase()
    addRect(db, 0, 0, 100, 100)
    const context = createContext(db)
    const cmd = new TestHatchCmd(settings())

    const first = cmd.resolveNearby(context, { x: 10, y: 10 }, { forPreview: true })
    const second = cmd.resolveNearby(
      context,
      { x: 11, y: 11 },
      { forPreview: true }
    )

    expect(first.status).toBe('found')
    // Same cached resolution object: cursor moves inside one cell do no work.
    expect(second).toBe(first)
  })

  test('does not reuse a pick resolution for another point in the same cell', () => {
    const db = new AcDbDatabase()
    addRect(db, 0, 0, 100, 100)
    addRect(db, 0, 0, 20, 20)
    const context = createContext(db)
    const cmd = new TestHatchCmd(settings())

    const first = cmd.resolveNearby(context, { x: 10, y: 10 })
    const second = cmd.resolveNearby(context, { x: 11, y: 11 })

    expect(first.status).toBe('found')
    expect(second.status).toBe('found')
    // Two picks inside one cell may target different regions, so the pick path
    // must solve again instead of returning the previous loop set.
    expect(second).not.toBe(first)
  })
})
