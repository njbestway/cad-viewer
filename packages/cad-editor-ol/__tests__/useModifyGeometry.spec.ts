import {
  AcDbArc,
  AcDbCircle,
  AcDbCurve,
  AcDbLine,
  AcDbPoint,
  AcDbRay,
  AcDbXline,
  AcGePoint3d
} from '@mlightcad/data-model'

import {
  alignmentMatrix,
  breakCurve,
  curveLength,
  divisionPoints,
  isModifiableCurve,
  lengthenCurve,
  measurePoints
} from '../src/composable/useModifyGeometry'

// The composable only touches AcApDocManager inside replaceEntity/placePoints
// (database commit helpers, not covered here); stub it so the pure geometry
// helpers stay testable without the heavy cad-simple-viewer runtime graph.
jest.mock('@mlightcad/cad-simple-viewer', () => ({
  AcApDocManager: { instance: {} }
}))

const p = (x: number, y: number, z = 0) => new AcGePoint3d(x, y, z)
const startOf = (curve: AcDbCurve) => curve.getPointAtParam(curve.startParam)!
const endOf = (curve: AcDbCurve) => curve.getPointAtParam(curve.endParam)!

describe('isModifiableCurve', () => {
  it('accepts finite curves and rejects infinite ones and non-curves', () => {
    expect(isModifiableCurve(new AcDbLine(p(0, 0), p(1, 0)))).toBe(true)
    expect(isModifiableCurve(new AcDbCircle(p(0, 0), 5))).toBe(true)
    expect(isModifiableCurve(new AcDbRay())).toBe(false)
    expect(isModifiableCurve(new AcDbXline())).toBe(false)
    expect(isModifiableCurve(new AcDbPoint())).toBe(false)
  })
})

describe('breakCurve', () => {
  it('removes the interior span of an open line', () => {
    const line = new AcDbLine(p(0, 0), p(10, 0))
    const pieces = breakCurve(line, p(3, 0), p(7, 0))
    expect(pieces).toBeDefined()
    expect(pieces!.length).toBe(2)
    expect(curveLength(pieces![0])).toBeCloseTo(3, 6)
    expect(curveLength(pieces![1])).toBeCloseTo(3, 6)
    expect(startOf(pieces![0]).distanceTo(p(0, 0))).toBeLessThan(1e-6)
    expect(endOf(pieces![0]).distanceTo(p(3, 0))).toBeLessThan(1e-6)
    expect(startOf(pieces![1]).distanceTo(p(7, 0))).toBeLessThan(1e-6)
    expect(endOf(pieces![1]).distanceTo(p(10, 0))).toBeLessThan(1e-6)
  })

  it('is order-independent for the two break points', () => {
    const line = new AcDbLine(p(0, 0), p(10, 0))
    const pieces = breakCurve(line, p(7, 0), p(3, 0))
    expect(pieces).toBeDefined()
    expect(pieces!.length).toBe(2)
    expect(curveLength(pieces![0])).toBeCloseTo(3, 6)
    expect(curveLength(pieces![1])).toBeCloseTo(3, 6)
  })

  it('removes the counter-clockwise span of a closed circle', () => {
    const circle = new AcDbCircle(p(0, 0), 5)
    const pieces = breakCurve(circle, p(5, 0), p(0, 5))
    expect(pieces).toBeDefined()
    expect(pieces!.length).toBe(1)
    // Three quarters of the circumference survive.
    expect(curveLength(pieces![0])).toBeCloseTo((2 * Math.PI * 5 * 3) / 4, 4)
    expect(startOf(pieces![0]).distanceTo(p(0, 5))).toBeLessThan(1e-6)
    expect(endOf(pieces![0]).distanceTo(p(5, 0))).toBeLessThan(1e-6)
  })

  it('returns undefined when both points project to the same parameter', () => {
    const line = new AcDbLine(p(0, 0), p(10, 0))
    expect(breakCurve(line, p(3, 5), p(3, -5))).toBeUndefined()
  })
})

describe('lengthenCurve', () => {
  it('shrinks from the end, keeping the start fixed', () => {
    const line = new AcDbLine(p(0, 0), p(10, 0))
    const pieces = lengthenCurve(line, 6, false)
    expect(pieces).toBeDefined()
    expect(pieces!.length).toBe(1)
    expect(curveLength(pieces![0])).toBeCloseTo(6, 6)
    expect(startOf(pieces![0]).distanceTo(p(0, 0))).toBeLessThan(1e-6)
    expect(endOf(pieces![0]).distanceTo(p(6, 0))).toBeLessThan(1e-6)
  })

  it('shrinks from the start, keeping the end fixed', () => {
    const line = new AcDbLine(p(0, 0), p(10, 0))
    const pieces = lengthenCurve(line, 6, true)
    expect(pieces).toBeDefined()
    expect(curveLength(pieces![0])).toBeCloseTo(6, 6)
    expect(startOf(pieces![0]).distanceTo(p(4, 0))).toBeLessThan(1e-6)
    expect(endOf(pieces![0]).distanceTo(p(10, 0))).toBeLessThan(1e-6)
  })

  it('extends the end along the line direction', () => {
    const line = new AcDbLine(p(0, 0), p(10, 0))
    const pieces = lengthenCurve(line, 15, false)
    expect(pieces).toBeDefined()
    expect(curveLength(pieces![0])).toBeCloseTo(15, 6)
    expect(startOf(pieces![0]).distanceTo(p(0, 0))).toBeLessThan(1e-6)
    expect(endOf(pieces![0]).distanceTo(p(15, 0))).toBeLessThan(1e-6)
    // The source entity must stay untouched (extension works on a clone).
    expect(curveLength(line)).toBeCloseTo(10, 6)
    expect(line.endPoint.distanceTo(p(10, 0))).toBeLessThan(1e-6)
  })

  it('extends the start backwards along the line direction', () => {
    const line = new AcDbLine(p(0, 0), p(10, 0))
    const pieces = lengthenCurve(line, 15, true)
    expect(pieces).toBeDefined()
    expect(curveLength(pieces![0])).toBeCloseTo(15, 6)
    expect(startOf(pieces![0]).distanceTo(p(-5, 0))).toBeLessThan(1e-6)
    expect(endOf(pieces![0]).distanceTo(p(10, 0))).toBeLessThan(1e-6)
  })

  it('shrinks an arc proportionally to its length', () => {
    const arc = new AcDbArc(p(0, 0), 5, 0, Math.PI / 2)
    const len = curveLength(arc)!
    const pieces = lengthenCurve(arc, len / 2, false)
    expect(pieces).toBeDefined()
    expect(curveLength(pieces![0])).toBeCloseTo(len / 2, 4)
    expect(startOf(pieces![0]).distanceTo(p(5, 0))).toBeLessThan(1e-6)
  })

  it('refuses closed curves, no-ops and invalid targets', () => {
    expect(lengthenCurve(new AcDbCircle(p(0, 0), 5), 10, false)).toBeUndefined()
    const line = new AcDbLine(p(0, 0), p(10, 0))
    expect(lengthenCurve(line, 10, false)).toBeUndefined()
    expect(lengthenCurve(line, 0, false)).toBeUndefined()
    expect(lengthenCurve(line, -3, false)).toBeUndefined()
  })
})

describe('divisionPoints', () => {
  it('places n-1 interior points at equal intervals', () => {
    const line = new AcDbLine(p(0, 0), p(10, 0))
    const points = divisionPoints(line, 4)
    expect(points.length).toBe(3)
    expect(points[0].x).toBeCloseTo(2.5, 6)
    expect(points[1].x).toBeCloseTo(5, 6)
    expect(points[2].x).toBeCloseTo(7.5, 6)
  })

  it('places a single midpoint for two segments', () => {
    const line = new AcDbLine(p(0, 0), p(10, 0))
    const points = divisionPoints(line, 2)
    expect(points.length).toBe(1)
    expect(points[0].x).toBeCloseTo(5, 6)
  })

  it('keeps division points on a circle', () => {
    const circle = new AcDbCircle(p(0, 0), 5)
    const points = divisionPoints(circle, 4)
    expect(points.length).toBe(3)
    for (const point of points) {
      expect(point.distanceTo(p(0, 0))).toBeCloseTo(5, 4)
    }
  })
})

describe('measurePoints', () => {
  it('places points at each full interval before the end', () => {
    const line = new AcDbLine(p(0, 0), p(10, 0))
    const points = measurePoints(line, 3)
    expect(points.length).toBe(3)
    const expectedXs = [3, 6, 9]
    points.forEach((point, i) => expect(point.x).toBeCloseTo(expectedXs[i], 6))
  })

  it('drops the trailing remainder shorter than the interval', () => {
    const line = new AcDbLine(p(0, 0), p(10, 0))
    const points = measurePoints(line, 4)
    expect(points.length).toBe(2)
    expect(points[0].x).toBeCloseTo(4, 6)
    expect(points[1].x).toBeCloseTo(8, 6)
  })

  it('returns nothing for intervals at or beyond the curve length', () => {
    const line = new AcDbLine(p(0, 0), p(10, 0))
    expect(measurePoints(line, 10)).toEqual([])
    expect(measurePoints(line, 20)).toEqual([])
    expect(measurePoints(line, 0)).toEqual([])
  })
})

describe('alignmentMatrix', () => {
  it('translates by a single equal-length pair', () => {
    const matrix = alignmentMatrix(p(0, 0), p(1, 0), p(5, 5), p(6, 5), false)
    expect(matrix).toBeDefined()
    const line = new AcDbLine(p(0, 0), p(1, 0))
    line.transformBy(matrix!)
    expect(line.startPoint.distanceTo(p(5, 5))).toBeLessThan(1e-6)
    expect(line.endPoint.distanceTo(p(6, 5))).toBeLessThan(1e-6)
  })

  it('rotates and scales by the pair-length ratio when asked', () => {
    const matrix = alignmentMatrix(p(0, 0), p(1, 0), p(0, 0), p(0, 2), true)
    expect(matrix).toBeDefined()
    const line = new AcDbLine(p(0, 0), p(2, 0))
    line.transformBy(matrix!)
    expect(line.startPoint.distanceTo(p(0, 0))).toBeLessThan(1e-6)
    expect(line.endPoint.distanceTo(p(0, 4))).toBeLessThan(1e-6)
  })

  it('rotates without scaling when scaling is declined', () => {
    const matrix = alignmentMatrix(p(0, 0), p(1, 0), p(0, 0), p(0, 1), false)
    expect(matrix).toBeDefined()
    const line = new AcDbLine(p(0, 0), p(2, 0))
    line.transformBy(matrix!)
    expect(line.endPoint.distanceTo(p(0, 2))).toBeLessThan(1e-6)
  })

  it('returns undefined for a degenerate source pair', () => {
    expect(
      alignmentMatrix(p(1, 1), p(1, 1), p(0, 0), p(5, 0), false)
    ).toBeUndefined()
  })
})