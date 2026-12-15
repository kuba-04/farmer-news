import { test } from 'node:test'
import assert from 'node:assert/strict'
import { finalizeEvent, generateSecretKey, getPublicKey } from 'nostr-tools/pure'
import { generateSeedWords, privateKeyFromSeedWords, validateWords } from 'nostr-tools/nip06'
import { createMemoryStores } from '@/api/stores/memory'
import { createChallenge, signIn } from '@/api/auth/sign-in'
import { AuthError, verifyAuthEvent } from '@/api/auth/verify'
import { getMe, hashToken, readCookie, SESSION_COOKIE, startSession, endSession } from '@/api/auth/session'
import { authEventTemplate } from '@/lib/auth-event'

const SITE = 'https://farmernews.club'
const sign = (sk, k1, url = SITE) => finalizeEvent(authEventTemplate(k1, url), sk)
const code = c => err => err instanceof AuthError && err.code === c

test('a recovery code is 12 words and always gives the same key', () => {
  const words = generateSeedWords()
  assert.equal(words.split(' ').length, 12)
  assert.ok(validateWords(words))
  assert.deepEqual(privateKeyFromSeedWords(words), privateKeyFromSeedWords(`  ${words.toUpperCase()}  `.toLowerCase().trim()))
  assert.equal(validateWords('ala ma kota'), false)
})

test('a signed sign-in event is checked', () => {
  const sk = generateSecretKey()
  const event = sign(sk, 'abc')
  assert.deepEqual(verifyAuthEvent(event, { siteUrl: SITE }), { pubkey: getPublicKey(sk), k1: 'abc' })

  // tampered content, a wrong key, another site, an old event, no challenge
  assert.throws(() => verifyAuthEvent({ ...event, content: 'x' }, { siteUrl: SITE }), code('signInFailed'))
  assert.throws(() => verifyAuthEvent({ ...event, pubkey: getPublicKey(generateSecretKey()) }, { siteUrl: SITE }), code('signInFailed'))
  assert.throws(() => verifyAuthEvent(sign(sk, 'abc', 'https://evil.example'), { siteUrl: SITE }), code('signInFailed'))
  assert.throws(() => verifyAuthEvent(event, { siteUrl: SITE, now: new Date(Date.now() + 3600e3) }), code('signInExpired'))
  const noChallenge = finalizeEvent({ ...authEventTemplate('x', SITE), tags: [['u', SITE]] }, sk)
  assert.throws(() => verifyAuthEvent(noChallenge, { siteUrl: SITE }), code('signInFailed'))
  assert.throws(() => verifyAuthEvent(null), code('signInFailed'))
  assert.throws(() => verifyAuthEvent({ ...event, kind: 1 }), code('signInFailed'))
})

test('sign up, sign in again, and a challenge works only once', async () => {
  const stores = createMemoryStores()
  const sk = generateSecretKey()

  const k1 = await createChallenge(stores)
  const { user, created } = await signIn(stores, { event: sign(sk, k1), mode: 'signup', name: 'jan_rolnik' }, { siteUrl: SITE })
  assert.equal(created, true)
  assert.equal(user.name, 'jan_rolnik')
  assert.equal(user.nostrPubkey, getPublicKey(sk))
  assert.equal(user.role, 'MEMBER')

  // replaying the same signed event fails
  await assert.rejects(signIn(stores, { event: sign(sk, k1), mode: 'login' }, { siteUrl: SITE }), code('signInExpired'))

  const again = await signIn(stores, { event: sign(sk, await createChallenge(stores)), mode: 'login' }, { siteUrl: SITE })
  assert.equal(again.user.id, user.id)
  assert.equal(again.created, false)
})

test('sign-up needs a valid, free name; login needs an account', async () => {
  const stores = createMemoryStores()
  const k1 = await createChallenge(stores)
  await signIn(stores, { event: sign(generateSecretKey(), k1), mode: 'signup', name: 'Ania' }, { siteUrl: SITE })

  await assert.rejects(signIn(stores, { event: sign(generateSecretKey(), await createChallenge(stores)), mode: 'signup', name: 'ania' }, { siteUrl: SITE }), code('nameTaken'))
  await assert.rejects(signIn(stores, { event: sign(generateSecretKey(), await createChallenge(stores)), mode: 'signup', name: 'a b' }, { siteUrl: SITE }), code('nameInvalid'))
  await assert.rejects(signIn(stores, { event: sign(generateSecretKey(), await createChallenge(stores)), mode: 'login' }, { siteUrl: SITE }), code('noAccount'))
  await assert.rejects(signIn(stores, { event: sign(generateSecretKey(), await createChallenge(stores)), mode: 'admin' }, { siteUrl: SITE }), code('signInFailed'))
})

test('"more options" creates an account with a generated name the first time', async () => {
  const stores = createMemoryStores()
  const sk = generateSecretKey()
  const first = await signIn(stores, { event: sign(sk, await createChallenge(stores)), mode: 'external' }, { siteUrl: SITE })
  assert.equal(first.created, true)
  assert.match(first.user.name, /^rolnik_[0-9a-f]{6}$/)
  const second = await signIn(stores, { event: sign(sk, await createChallenge(stores)), mode: 'external' }, { siteUrl: SITE })
  assert.equal(second.user.id, first.user.id)
})

test('a session cookie identifies the user until sign-out', async () => {
  const stores = createMemoryStores()
  const user = await stores.users.create({ nostrPubkey: 'a'.repeat(64), name: 'kasia' })
  const setCookie = await startSession(stores, user.id)
  assert.match(setCookie, /^fn_session=[\w-]+; Path=\/; HttpOnly; SameSite=Lax; Max-Age=\d+$/)

  const token = setCookie.split(';')[0].split('=')[1]
  const req = { headers: { cookie: `other=1; ${SESSION_COOKIE}=${token}` } }
  assert.equal(readCookie(req, SESSION_COOKIE), token)
  assert.equal((await getMe(req, stores)).id, user.id)
  // only the hash is stored
  assert.ok(await stores.auth.getSession(hashToken(token)))
  assert.equal(await stores.auth.getSession(token), null)

  assert.match(await endSession(req, stores), /Max-Age=0/)
  assert.equal(await getMe(req, stores), null)
  assert.equal(await getMe({ headers: { cookie: `${SESSION_COOKIE}=nonsense` } }, stores), null)
  assert.equal(await getMe({ headers: {} }, stores), null)
})
