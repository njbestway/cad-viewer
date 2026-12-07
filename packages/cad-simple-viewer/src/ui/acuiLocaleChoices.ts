import type { AcApLocale } from '../i18n/AcApI18n.js'

/**
 * Locales offered by the built-in simple UI language picker when
 * {@link AcUiSimpleUiOptions.localeChoices} is omitted.
 */
export const ACUI_TOOLBAR_LOCALES: readonly AcApLocale[] = [
  'en',
  'zh',
  'ja',
  'ko',
  'cs',
  'tr',
  'ar'
]

/**
 * Validates and freezes a host-supplied language-picker list.
 *
 * @param choices - Locales to offer in the picker.
 * @returns A frozen copy of `choices`.
 * @throws If the list is empty, has duplicates, or includes an unsupported locale.
 */
export function acuiValidateLocaleChoices(
  choices: readonly AcApLocale[]
): readonly AcApLocale[] {
  if (
    choices.length === 0 ||
    new Set(choices).size !== choices.length ||
    choices.some(locale => !ACUI_TOOLBAR_LOCALES.includes(locale))
  ) {
    throw new Error('Locale choices must contain distinct supported locales')
  }
  return Object.freeze([...choices])
}
