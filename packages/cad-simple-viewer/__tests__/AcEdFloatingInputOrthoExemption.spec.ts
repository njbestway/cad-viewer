/** @jest-environment jsdom */

import { AcDbDatabase, acdbHostApplicationServices } from '@mlightcad/data-model'

import { AcEdFloatingInput } from '../src/editor/input/ui/AcEdFloatingInput'
import type { AcEdFloatingInputOptions } from '../src/editor/input/ui/AcEdFloatingInputTypes'

const mockRubberBandStarts: unknown[] = []

// No host application services in unit tests; dynamic input stays off so the
// constructor never reads the working database.
jest.mock('../src/editor/input/AcEdDynamicInput', () => ({
  acedIsDynamicInputEnabled: () => false
}))

jest.mock('../src/editor/input/ui/AcEdRubberBand', () => ({
  AcEdRubberBand: class AcEdRubberBand {
    start(basePoint: unknown) {
      mockRubberBandStarts.push(basePoint)
    }
    update() {}
    dispose() {}
  }
}))

function makeView() {
  const canvas = document.createElement('div')
  const container = document.createElement('div')
  document.body.appendChild(container)
  container.appendChild(canvas)
  const listener = () => ({
    addEventListener: () => {},
    removeEventListener: () => {}
  })
  return {
    canvas,
    container,
    hasCursorPos: false,
    events: {
      viewChanged: listener(),
      viewResize: listener()
    }
  }
}

function createInput(
  overrides: Partial<AcEdFloatingInputOptions<number>> = {}
) {
  const view = makeView()
  const options: AcEdFloatingInputOptions<number> = {
    parent: view.canvas,
    inputCount: 2,
    disableOSnap: true,
    validate: raw => {
      const x = Number(raw.x)
      const y = Number(raw.y)
      return Number.isFinite(x) && Number.isFinite(y)
        ? { isValid: true, value: x + y }
        : { isValid: false }
    },
    getDynamicValue: () => ({ value: 0, raw: { x: '0', y: '0' } }),
    ...overrides
  } as AcEdFloatingInputOptions<number>
  // The mock view only implements the surface the constructor touches.
  const input = new AcEdFloatingInput<number>(view as never, options)
  return input as unknown as { orthoReferencePoint?: { x: number; y: number } }
}

describe('AcEdFloatingInput ortho reference resolution', () => {
  beforeEach(() => {
    mockRubberBandStarts.length = 0
    acdbHostApplicationServices().workingDatabase = new AcDbDatabase()
  })

  it('keeps tracking exempt when orthoReferencePoint is undefined even with a base point', () => {
    // RECTANG's second corner supplies a base point for the rubber band but
    // opts out of ORTHO/polar tracking; the constructor must not fall back
    // to the base point as the ortho reference.
    const input = createInput({
      basePoint: { x: 10, y: 20 },
      orthoReferencePoint: undefined
    })
    expect(input.orthoReferencePoint).toBeUndefined()
    // The rubber band still anchors at the base point.
    expect(mockRubberBandStarts).toEqual([{ x: 10, y: 20 }])
  })

  it('uses an explicit orthoReferencePoint when provided', () => {
    const input = createInput({
      basePoint: { x: 10, y: 20 },
      orthoReferencePoint: { x: 1, y: 2 }
    })
    expect(input.orthoReferencePoint).toEqual({ x: 1, y: 2 })
  })

  it('has no ortho reference without base point or explicit reference', () => {
    const input = createInput()
    expect(input.orthoReferencePoint).toBeUndefined()
    expect(mockRubberBandStarts).toEqual([])
  })
})