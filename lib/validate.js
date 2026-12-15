import { CATEGORIES } from '@/lib/categories'
import { NAME_MAX, TEXT_MAX, TITLE_MAX, TITLE_MIN, URL_MAX } from '@/lib/constants'

// Each check returns an error code; the UI translates it from messages "Errors".
// Codes are shared by the client form and the API so both say the same thing.

function clean (value) {
  return typeof value === 'string' ? value.trim() : ''
}

export function normalizeUrl (value) {
  const raw = clean(value)
  if (!raw) return null
  const withScheme = /^[a-z][a-z0-9+.-]*:/i.test(raw) ? raw : `https://${raw}`
  try {
    const url = new URL(withScheme)
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return undefined
    if (!url.hostname.includes('.')) return undefined
    return url.toString()
  } catch {
    return undefined
  }
}

// returns { values, errors } where errors maps a field to an error code
export function validatePost ({ title, url, text, category } = {}) {
  const errors = {}
  const values = {
    title: clean(title),
    url: normalizeUrl(url),
    text: clean(text) || null,
    category: clean(category)
  }
  if (values.title.length < TITLE_MIN) errors.title = 'titleTooShort'
  else if (values.title.length > TITLE_MAX) errors.title = 'titleTooLong'
  if (values.url === undefined) errors.url = 'urlInvalid'
  else if (values.url && values.url.length > URL_MAX) errors.url = 'urlTooLong'
  if (values.text && values.text.length > TEXT_MAX) errors.text = 'textTooLong'
  if (!CATEGORIES.includes(values.category)) errors.category = 'categoryRequired'
  return { values, errors }
}

export function validateComment ({ text } = {}) {
  const errors = {}
  const values = { text: clean(text) }
  if (!values.text) errors.text = 'textRequired'
  else if (values.text.length > TEXT_MAX) errors.text = 'textTooLong'
  return { values, errors }
}

export function validateName (name) {
  const value = clean(name)
  if (!/^[\p{L}\p{N}_]+$/u.test(value) || value.length > NAME_MAX) return { value, error: 'nameInvalid' }
  return { value, error: null }
}
