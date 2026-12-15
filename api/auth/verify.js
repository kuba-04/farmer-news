import { verifyEvent } from 'nostr-tools/pure'
import { AUTH_EVENT_KIND } from '@/lib/auth-event'

// Port of stacker.news nostrEventAuth (MIT; see THIRD_PARTY_NOTICES.md): check
// that a signed sign-in event is well formed, signed by its pubkey, recent,
// bound to this site, and carries a challenge. Returns { pubkey, k1 } or throws
// an AuthError with a code the UI translates.

export const EVENT_MAX_AGE_SECONDS = 10 * 60

export class AuthError extends Error {
  constructor (code, status = 400) {
    super(code)
    this.name = 'AuthError'
    this.code = code
    this.status = status
  }
}

const HEX64 = /^[0-9a-f]{64}$/

function tag (event, name) {
  const found = event.tags.find(t => Array.isArray(t) && t[0] === name)
  return typeof found?.[1] === 'string' ? found[1] : null
}

function sameOrigin (a, b) {
  try {
    return new URL(a).origin === new URL(b).origin
  } catch {
    return false
  }
}

export function verifyAuthEvent (event, { siteUrl, now = new Date() } = {}) {
  if (!event || typeof event !== 'object' || Array.isArray(event)) throw new AuthError('signInFailed')
  if (typeof event.pubkey !== 'string' || !HEX64.test(event.pubkey)) throw new AuthError('signInFailed')
  if (!Array.isArray(event.tags) || typeof event.content !== 'string') throw new AuthError('signInFailed')
  if (event.kind !== AUTH_EVENT_KIND) throw new AuthError('signInFailed')

  // the id is the hash of the event and the signature is the pubkey's. Copy
  // only the plain fields: nostr-tools remembers a passed check on the object
  // itself, and that mark must not come along.
  const { id, pubkey, created_at: createdAt, kind, tags, content, sig } = event
  let valid = false
  try {
    valid = verifyEvent({ id, pubkey, created_at: createdAt, kind, tags, content, sig })
  } catch {}
  if (!valid) throw new AuthError('signInFailed')

  const k1 = tag(event, 'challenge')
  if (!k1) throw new AuthError('signInFailed')

  const age = now.getTime() / 1000 - event.created_at
  if (!Number.isFinite(age) || Math.abs(age) > EVENT_MAX_AGE_SECONDS) throw new AuthError('signInExpired')

  // an event signed for another site cannot be used here
  if (siteUrl && !sameOrigin(tag(event, 'u'), siteUrl)) throw new AuthError('signInFailed')

  return { pubkey: event.pubkey, k1 }
}
