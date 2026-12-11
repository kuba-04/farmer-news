// Locale settings shared by Next's i18n routing and next-intl.
// Polish is the default and has no URL prefix; English lives under /en.
// URL paths stay in English for every locale; only visible text is translated.
export const LOCALES = ['pl', 'en']
export const DEFAULT_LOCALE = 'pl'
export const TIME_ZONE = 'Europe/Warsaw'

export function normalizeLocale (locale) {
  return LOCALES.includes(locale) ? locale : DEFAULT_LOCALE
}

export async function loadMessages (locale) {
  const l = normalizeLocale(locale)
  return (await import(`../messages/${l}.json`)).default
}
