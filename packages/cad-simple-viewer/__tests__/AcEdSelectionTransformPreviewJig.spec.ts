import type { AcDbEntity } from '@mlightcad/data-model'

import {
  type AcEdSelectionPreviewTransform,
  AcEdSelectionTransformPreviewJig} from '../src/editor/input/AcEdSelectionPreviewJig.js'
import type { AcEdBaseView } from '../src/editor/view/AcEdBaseView.js'

/**
 * Session-hidden lookup consulted by `restoreSources`. Mutated per test through
 * the `mock`-prefixed binding so the jest.mock factory can close over it.
 */
const mockDoc = {
  isObjectHidden: (_id: string) => false
}

jest.mock('../src/app/index.js', () => ({
  AcApDocManager: {
    instance: {
      get curDocument() {
        return mockDoc
      }
    }
  }
}))

interface ViewCall {
  kind: 'visible' | 'highlight'
  id?: string
  visible?: boolean
  ids?: string[]
}

function makeEntity(id: string) {
  return { objectId: id, clone: () => makeEntity(id) }
}

function makeView(
  opts: {
    inScene?: Set<string>
    initialVisible?: Map<string, boolean>
    selected?: Set<string>
  } = {}
) {
  const inScene = opts.inScene ?? new Set(['e1'])
  const visible = new Map(opts.initialVisible ?? [['e1', true]])
  const selected = opts.selected ?? new Set<string>()
  const calls: ViewCall[] = []
  const view = {
    hasEntity: (id: string) => inScene.has(id),
    getEntityVisible: (id: string) => visible.get(id),
    setEntitySceneVisible: (id: string, v: boolean) => {
      visible.set(id, v)
      calls.push({ kind: 'visible', id, visible: v })
      return true
    },
    // Force the legacy transient-clone path (no GPU batch overlay).
    createEntityPreview: () => null,
    removeEntityPreview: () => {},
    updateEntityPreview: () => {},
    addTransientEntity: () => {},
    removeTransientEntity: () => {},
    updateTransientPreviewTransforms: () => {},
    updateEntity: () => {},
    selectionSet: { has: (id: string) => selected.has(id) },
    highlight: (ids: string[]) => {
      calls.push({ kind: 'highlight', ids })
    }
  }
  return { view, visible, calls, selected }
}

class TestTransformJig extends AcEdSelectionTransformPreviewJig<number> {
  protected buildTransforms(_value: number): AcEdSelectionPreviewTransform[] {
    return []
  }
}

function makeJig(
  view: ReturnType<typeof makeView>['view'],
  hideSources: boolean,
  ids = ['e1']
) {
  const entities = ids.map(makeEntity) as unknown as AcDbEntity[]
  return new TestTransformJig(
    view as unknown as AcEdBaseView,
    entities,
    1,
    hideSources
  )
}

describe('AcEdSelectionTransformPreviewJig source visibility', () => {
  afterEach(() => {
    mockDoc.isObjectHidden = () => false
  })

  it('hides visible sources during the drag and restores + rehighlights on end', () => {
    const { view, visible, calls, selected } = makeView({
      selected: new Set(['e1'])
    })
    const jig = makeJig(view, true)

    expect(visible.get('e1')).toBe(false)
    expect(calls).toContainEqual({ kind: 'visible', id: 'e1', visible: false })

    jig.end()

    expect(visible.get('e1')).toBe(true)
    expect(selected.has('e1')).toBe(true)
    expect(calls).toContainEqual({ kind: 'highlight', ids: ['e1'] })
  })

  it('keeps sources visible when hideSources is false (COPY / MIRROR)', () => {
    const { view, visible, calls } = makeView()
    const jig = makeJig(view, false)

    expect(visible.get('e1')).toBe(true)
    expect(calls.some(c => c.kind === 'visible')).toBe(false)

    jig.end()

    expect(visible.get('e1')).toBe(true)
    expect(calls.some(c => c.kind === 'highlight')).toBe(false)
  })

  it('restores a pre-hidden source to hidden rather than forcing it visible', () => {
    const { view, visible, calls } = makeView({
      initialVisible: new Map([['e1', false]])
    })
    const jig = makeJig(view, true)

    // Already hidden: the constructor must not toggle it.
    expect(calls.some(c => c.kind === 'visible')).toBe(false)

    jig.end()

    expect(visible.get('e1')).toBe(false)
    expect(calls.some(c => c.kind === 'highlight')).toBe(false)
  })

  it('skips sources that are not present in the scene', () => {
    const { view, visible, calls } = makeView({ inScene: new Set() })
    const jig = makeJig(view, true)

    expect(calls.some(c => c.kind === 'visible')).toBe(false)

    jig.end()

    expect(visible.get('e1')).toBe(true)
    expect(calls.some(c => c.kind === 'highlight')).toBe(false)
  })

  it('keeps session-hidden objects (HIDEOBJECTS) hidden on restore', () => {
    mockDoc.isObjectHidden = () => true
    const { view, visible, calls } = makeView()
    const jig = makeJig(view, true)

    expect(visible.get('e1')).toBe(false)

    jig.end()

    expect(visible.get('e1')).toBe(false)
    expect(calls.some(c => c.kind === 'highlight')).toBe(false)
  })

  it('does not rehighlight sources that are no longer selected', () => {
    const { view, visible, calls } = makeView({ selected: new Set() })
    const jig = makeJig(view, true)
    jig.end()

    expect(visible.get('e1')).toBe(true)
    expect(calls.some(c => c.kind === 'highlight')).toBe(false)
  })
})