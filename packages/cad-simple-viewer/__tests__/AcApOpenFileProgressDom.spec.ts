/** @jest-environment jsdom */

jest.mock('@mlightcad/data-model', () => ({
  accmYieldForPaint: async () => {}
}))
jest.mock('../src/editor', () => ({ eventBus: { emit: jest.fn() } }))
jest.mock('../src/i18n', () => ({ AcApI18n: { t: (key: string) => key } }))

import type { AcDbProgressdEventArgs } from '@mlightcad/data-model'

import { AcApOpenFileProgressController } from '../src/app/AcApOpenFileProgressController'

it('shows and hides the progress overlay with the DOM state', async () => {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const controller = new AcApOpenFileProgressController(host)
  const overlay = host.querySelector<HTMLElement>('.ml-ccl-overlay')
  expect(overlay).not.toBeNull()
  const database = {} as AcDbProgressdEventArgs['database']
  await controller.beginOpen(database)
  expect(overlay!.style.display).toBe('flex')
  controller.handle({
    database,
    percentage: 100,
    stage: 'CONVERSION',
    subStage: 'END',
    subStageStatus: 'END'
  })
  expect(overlay!.style.display).toBe('none')
  host.remove()
})
