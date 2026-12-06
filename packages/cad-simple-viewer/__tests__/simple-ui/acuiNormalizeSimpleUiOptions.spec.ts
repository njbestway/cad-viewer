import { acuiValidateLocaleChoices } from '../../src/ui/acuiLocaleChoices'
import { acuiNormalizeSimpleUiOptions } from '../../src/ui/acuiNormalizeSimpleUiOptions'

describe('acuiNormalizeSimpleUiOptions localeChoices', () => {
  it('validates and freezes localeChoices during normalize', () => {
    const choices = ['en', 'ja'] as const
    const normalized = acuiNormalizeSimpleUiOptions({
      localeChoices: choices,
      toolbar: { enabled: false }
    })

    expect(normalized.localeChoices).toEqual(['en', 'ja'])
    expect(Object.isFrozen(normalized.localeChoices)).toBe(true)
    expect(normalized.localeChoices).not.toBe(choices)
  })

  it('rejects invalid localeChoices before chrome starts building UI', () => {
    expect(() =>
      acuiNormalizeSimpleUiOptions({ localeChoices: [] })
    ).toThrow(/distinct supported locales/)
    expect(() =>
      acuiValidateLocaleChoices(['en', 'en'])
    ).toThrow(/distinct supported locales/)
  })
})
