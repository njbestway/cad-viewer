import { AcGePoint3d } from '@mlightcad/data-model'

import { AcPdfGroup } from '../src/renderer/AcPdfGroup'
import { AcPdfRenderer } from '../src/renderer/AcPdfRenderer'

describe('AcPdfRenderer.group entity accumulation', () => {
  it('removes grouped children from the accumulator without leaving orphans', () => {
    const renderer = new AcPdfRenderer()
    const a = renderer.lines([
      new AcGePoint3d(0, 0, 0),
      new AcGePoint3d(1, 0, 0)
    ])
    const b = renderer.lines([
      new AcGePoint3d(0, 1, 0),
      new AcGePoint3d(1, 1, 0)
    ])
    const group = renderer.group([a, b])
    expect(group).toBeInstanceOf(AcPdfGroup)
    // Only the group remains as a root; children must not double-paint.
    const roots = (renderer as unknown as { _entities: unknown[] })._entities
    expect(roots).toEqual([group])
  })

  it('handles non-suffix removals when templates sit between children', () => {
    const renderer = new AcPdfRenderer()
    const keep = renderer.lines([
      new AcGePoint3d(0, 0, 0),
      new AcGePoint3d(1, 0, 0)
    ])
    const a = renderer.lines([
      new AcGePoint3d(0, 1, 0),
      new AcGePoint3d(1, 1, 0)
    ])
    const b = renderer.lines([
      new AcGePoint3d(0, 2, 0),
      new AcGePoint3d(1, 2, 0)
    ])
    // _entities = [keep, a, b, decoy]; group([a, b]) is not a suffix.
    const decoy = renderer.lines([
      new AcGePoint3d(0, 3, 0),
      new AcGePoint3d(1, 3, 0)
    ])
    const group = renderer.group([a, b])
    const roots = (renderer as unknown as { _entities: unknown[] })._entities
    expect(roots).toEqual([keep, decoy, group])
  })

  it('skips accumulator work during collect passes', () => {
    const renderer = new AcPdfRenderer()
    const state = renderer as unknown as {
      _entities: unknown[]
      _accumulateEntities: boolean
    }
    renderer.beginCollectPass()
    expect(state._accumulateEntities).toBe(false)
    const a = renderer.lines([
      new AcGePoint3d(0, 0, 0),
      new AcGePoint3d(1, 0, 0)
    ])
    const b = renderer.lines([
      new AcGePoint3d(0, 1, 0),
      new AcGePoint3d(1, 1, 0)
    ])
    const group = renderer.group([a, b])
    expect(group).toBeInstanceOf(AcPdfGroup)
    expect(state._entities).toEqual([])
    renderer.endCollectPass()
    expect(state._accumulateEntities).toBe(true)
  })
})
