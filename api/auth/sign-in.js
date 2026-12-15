import { validateName } from '@/lib/validate'
import { StoreConflictError } from '@/api/stores/errors'
import { AuthError, verifyAuthEvent } from './verify'
import { CHALLENGE_SECONDS, newChallenge } from './session'

// Sign-up and sign-in with a signed challenge (see lib/auth-event.js).
//
//   mode "signup"    a key made in the browser at /signup; creates the account
//                    with the chosen name
//   mode "login"     a key kept on this device or typed in as a recovery code;
//                    the account must exist
//   mode "external"  a Nostr extension or remote signer ("more options"); signs
//                    in, or creates an account with a generated name the first time

export const SIGN_IN_MODES = ['signup', 'login', 'external']

export async function createChallenge (stores, now = new Date()) {
  const k1 = newChallenge()
  await stores.auth.createChallenge({ k1, expiresAt: new Date(now.getTime() + CHALLENGE_SECONDS * 1000) })
  return k1
}

// a free name like "rolnik_3fa2c1" for accounts made through "more options"
async function generatedName (stores, pubkey) {
  for (let len = 6; len <= 16; len += 2) {
    const name = `rolnik_${pubkey.slice(0, len)}`
    if (!await stores.users.getByName(name)) return name
  }
  return `rolnik_${pubkey.slice(0, 24)}`
}

// returns { user, created } or throws AuthError
export async function signIn (stores, { event, mode, name }, { siteUrl, now = new Date() } = {}) {
  if (!SIGN_IN_MODES.includes(mode)) throw new AuthError('signInFailed')

  let wanted = null
  if (mode === 'signup') {
    const { value, error } = validateName(name)
    if (error) throw new AuthError(error)
    // check the name before using up the challenge, so the user can pick another
    if (await stores.users.getByName(value)) throw new AuthError('nameTaken', 409)
    wanted = value
  }

  const { pubkey, k1 } = verifyAuthEvent(event, { siteUrl, now })
  if (!await stores.auth.consumeChallenge(k1, now)) throw new AuthError('signInExpired')

  const existing = await stores.users.getByPubkey(pubkey)
  if (existing) return { user: existing, created: false }
  if (mode === 'login') throw new AuthError('noAccount', 404)

  try {
    const user = await stores.users.create({
      nostrPubkey: pubkey,
      name: wanted ?? await generatedName(stores, pubkey)
    })
    return { user, created: true }
  } catch (err) {
    if (err instanceof StoreConflictError) {
      if (err.field === 'name') throw new AuthError('nameTaken', 409)
      // the same key signed up twice at once; the other request made the account
      const user = await stores.users.getByPubkey(pubkey)
      if (user) return { user, created: false }
    }
    throw err
  }
}
