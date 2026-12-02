/**
 * @jest-environment jsdom
 */
import { AcApProgress } from '../src/app/AcApProgress'

describe('AcApProgress', () => {
  let host: HTMLElement
  let progress: AcApProgress

  beforeEach(() => {
    host = document.createElement('div')
    document.body.appendChild(host)
  })

  afterEach(() => {
    progress?.destroy()
    host.remove()
  })

  it('shows the BestWay brand text instead of the ML logo icon', () => {
    progress = new AcApProgress({ host })

    const brand = progress.root.querySelector('.ml-ccl-spinner-brand')
    expect(brand).not.toBeNull()
    expect(brand!.textContent).toBe('BestWay')
    expect(progress.root.querySelector('svg')).toBeNull()
    expect(progress.root.querySelector('.ml-ccl-spinner-icon')).toBeNull()
  })

  it('omits the brand text when showBrand is false', () => {
    progress = new AcApProgress({ host, showBrand: false })

    expect(progress.root.querySelector('.ml-ccl-spinner-brand')).toBeNull()
    expect(progress.root.querySelector('.ml-ccl-spinner')).not.toBeNull()
  })

  it('scales the brand font size with the configured ring size', () => {
    progress = new AcApProgress({ host, size: '100px' })

    const brand = progress.root.querySelector<HTMLElement>(
      '.ml-ccl-spinner-brand'
    )
    expect(brand!.style.getPropertyValue('--ml-ccl-ring-size')).toBe('100px')
  })

  it('shows and hides the message text', () => {
    progress = new AcApProgress({ host })

    progress.setMessage('Loading data…')
    expect(progress.messageEl.textContent).toBe('Loading data…')
    expect(progress.messageEl.style.display).toBe('block')

    progress.setMessage('')
    expect(progress.messageEl.style.display).toBe('none')
  })
})
