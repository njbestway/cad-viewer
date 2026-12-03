/**
 * Tracking-reference resolution contract.
 *
 * `disableTracking` must exempt a point prompt from ORTHO / polar tracking
 * entirely — including prompts that pass a base point (RECTANG second
 * corner). Previously the base-point branch won over `disableTracking`, so
 * ortho mode flattened the rectangle's opposite corner onto the first
 * corner's axis and the rectangle could never be created.
 */
import { acedResolveTrackingReference } from '../src/editor/input/AcEdPolarTracking'

const base = { x: 10, y: 20 }
const last = { x: 1, y: 2 }

describe('acedResolveTrackingReference', () => {
  test('disableTracking exempts prompts even when a base point is used', () => {
    expect(acedResolveTrackingReference(true, base, true, last)).toBeUndefined()
  })

  test('disableTracking exempts prompts without a base point', () => {
    expect(acedResolveTrackingReference(false, undefined, true, last)).toBeUndefined()
  })

  test('base point wins over the editor last point when tracking is on', () => {
    expect(acedResolveTrackingReference(true, base, false, last)).toBe(base)
  })

  test('falls back to the editor last point without a base point', () => {
    expect(acedResolveTrackingReference(false, undefined, false, last)).toBe(last)
  })

  test('no reference when neither base point nor last point exists', () => {
    expect(
      acedResolveTrackingReference(false, undefined, false, undefined)
    ).toBeUndefined()
  })

  test('useBasePoint without a base point falls back to last point', () => {
    expect(acedResolveTrackingReference(true, undefined, false, last)).toBe(last)
  })
})