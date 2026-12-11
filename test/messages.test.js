import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { IntlMessageFormat } from 'intl-messageformat'
import { LOCALES, DEFAULT_LOCALE, normalizeLocale } from '@/lib/i18n'

const load = locale => JSON.parse(readFileSync(new URL(`../messages/${locale}.json`, import.meta.url)))

function keys (obj, prefix = '') {
  return Object.entries(obj).flatMap(([k, v]) =>
    typeof v === 'object' ? keys(v, `${prefix}${k}.`) : [`${prefix}${k}`])
}

function get (obj, path) {
  return path.split('.').reduce((o, k) => o[k], obj)
}

test('Polish is the default locale', () => {
  assert.equal(DEFAULT_LOCALE, 'pl')
  assert.equal(normalizeLocale('de'), 'pl')
  assert.equal(normalizeLocale('en'), 'en')
})

test('every locale has the same message keys as Polish', () => {
  const pl = keys(load('pl')).sort()
  for (const locale of LOCALES) {
    assert.deepEqual(keys(load(locale)).sort(), pl, `${locale}.json keys differ from pl.json`)
  }
})

test('every message is valid ICU syntax', () => {
  for (const locale of LOCALES) {
    const messages = load(locale)
    for (const key of keys(messages)) {
      assert.doesNotThrow(() => new IntlMessageFormat(get(messages, key), locale), `${locale}: ${key}`)
    }
  }
})

test('Polish plurals use the right forms', () => {
  const comments = new IntlMessageFormat(load('pl').Home.comments, 'pl')
  assert.equal(comments.format({ count: 0 }), 'brak komentarzy')
  assert.equal(comments.format({ count: 1 }), '1 komentarz')
  assert.equal(comments.format({ count: 3 }), '3 komentarze')
  assert.equal(comments.format({ count: 5 }), '5 komentarzy')
  assert.equal(comments.format({ count: 22 }), '22 komentarze')
})
