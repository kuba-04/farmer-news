import { test } from 'node:test'
import assert from 'node:assert/strict'
import { decodeCursor, encodeCursor, nextCursorEncoded } from '@/lib/cursor'
import { normalizeUrl, validateComment, validateName, validatePost } from '@/lib/validate'
import { hotScore } from '@/api/item/ranking'
import { readCookie } from '@/lib/dev-auth'
import { errorKeys } from '@/lib/errors'

test('cursors keep the first page time and move by the page size', () => {
  const time = new Date('2026-12-15T10:00:00Z')
  const next = decodeCursor(nextCursorEncoded({ offset: 0, time }, 30))
  assert.equal(next.offset, 30)
  assert.equal(next.time.toISOString(), time.toISOString())
})

test('a broken cursor starts from the first page', () => {
  assert.equal(decodeCursor('not base64 json').offset, 0)
  assert.equal(decodeCursor(encodeCursor({ offset: -5, time: 'x' })).offset, 0)
})

test('links get https when the scheme is missing; other schemes are refused', () => {
  assert.equal(normalizeUrl('arimr.gov.pl/nabory'), 'https://arimr.gov.pl/nabory')
  assert.equal(normalizeUrl(' http://imgw.pl '), 'http://imgw.pl/')
  assert.equal(normalizeUrl('javascript:alert(1)'), undefined)
  assert.equal(normalizeUrl('localhost'), undefined)
  assert.equal(normalizeUrl(''), null)
})

test('a valid post is trimmed and empty text becomes null', () => {
  const { values, errors } = validatePost({ title: '  Ceny rzepaku  ', text: '  ', category: 'market' })
  assert.deepEqual(errors, {})
  assert.deepEqual(values, { title: 'Ceny rzepaku', url: null, text: null, category: 'market' })
})

test('replies need text', () => {
  assert.deepEqual(validateComment({ text: '   ' }).errors, { text: 'textRequired' })
  assert.deepEqual(validateComment({ text: 'Dzięki!' }).errors, {})
})

test('names allow Polish letters, digits and underscores', () => {
  assert.equal(validateName('Gospodarstwo_Łąki_2').error, null)
  assert.equal(validateName('jan kowalski').error, 'nameInvalid')
  assert.equal(validateName('').error, 'nameInvalid')
})

test('hot ranking favours points but decays with age', () => {
  const now = new Date('2026-12-15T12:00:00Z')
  const hoursAgo = h => new Date(now - h * 3600 * 1000)
  const fresh = hotScore({ upvotes: 5, ncomments: 0, createdAt: hoursAgo(1) }, now)
  const old = hotScore({ upvotes: 5, ncomments: 0, createdAt: hoursAgo(24) }, now)
  const popularOld = hotScore({ upvotes: 200, ncomments: 40, createdAt: hoursAgo(24) }, now)
  assert.ok(fresh > old)
  assert.ok(popularOld > fresh)
})

test('the dev sign-in cookie is read from the cookie header', () => {
  assert.equal(readCookie({ headers: { cookie: 'a=1; fn_dev_user=42' } }, 'fn_dev_user'), '42')
  assert.equal(readCookie({ headers: {} }, 'fn_dev_user'), null)
})

test('API errors map to translation keys', () => {
  const err = code => ({ errors: [{ extensions: { code, reason: 'ownItem', fields: { title: 'titleTooShort' } } }] })
  assert.deepEqual(errorKeys(err('BAD_USER_INPUT')), { form: null, fields: { title: 'titleTooShort' } })
  assert.equal(errorKeys(err('FORBIDDEN')).form, 'ownItem')
  assert.equal(errorKeys(new Error('network')).form, 'generic')
})
