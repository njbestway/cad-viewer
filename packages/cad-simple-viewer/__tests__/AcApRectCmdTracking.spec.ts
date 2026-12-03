/**
 * RECTANG must not let ORTHO / polar tracking constrain its opposite corner:
 * the rectangle is axis-aligned by construction, and AutoCAD's RECTANG is
 * immune to ORTHOMODE. The second-corner prompt therefore has to opt out of
 * tracking (`disableTracking`), otherwise ortho mode collapses the corner
 * onto the first corner's axis and `updateRect` rejects the rectangle.
 */
jest.mock('../src/app', () => ({
  AcApDocManager: {
    instance: {
      editor: {
        getPoint: jest.fn()
      }
    }
  }
}))

// ESM-only published package; cut the AcEdMTextEditor import chain the same
// way AcEdMTextEditor.spec.ts does.
jest.mock(
  '@mlightcad/mtext-input-box',
  () => ({
    MTextInputBox: class MTextInputBox {}
  }),
  { virtual: true }
)

import { AcApDocManager } from '../src/app'
import { AcApRectCmd } from '../src/command/draw/AcApRectCmd'
import { AcEdPromptStatus } from '../src/editor'
import type { AcEdPromptPointOptions } from '../src/editor/input/prompt/AcEdPromptPointOptions'

describe('AcApRectCmd tracking exemption', () => {
  test('second-corner prompt disables tracking while keeping the base point', async () => {
    const getPoint = AcApDocManager.instance.editor.getPoint as jest.Mock
    const prompts: AcEdPromptPointOptions[] = []
    getPoint.mockImplementation(async (prompt: AcEdPromptPointOptions) => {
      prompts.push(prompt)
      return {
        status: AcEdPromptStatus.OK,
        value:
          prompts.length === 1 ? { x: 0, y: 0, z: 0 } : { x: 10, y: 10, z: 0 }
      }
    })

    const appendEntity = jest.fn()
    const context = {
      doc: {
        database: {
          tables: { blockTable: { modelSpace: { appendEntity } } }
        }
      },
      view: {}
    }
    await new AcApRectCmd().execute(context as never)

    expect(prompts).toHaveLength(2)
    const cornerPrompt = prompts[1]
    // The base point still drives the jig preview / rubber band origin.
    expect(cornerPrompt.useBasePoint).toBe(true)
    expect(cornerPrompt.basePoint).toBeDefined()
    // ...but tracking must not constrain the picked corner.
    expect(cornerPrompt.disableTracking).toBe(true)
    expect(appendEntity).toHaveBeenCalledTimes(1)
  })
})