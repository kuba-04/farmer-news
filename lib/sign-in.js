import { authEventTemplate } from '@/lib/auth-event'
import { loadAccount, signWithStoredKey } from '@/lib/key-store'

// Browser side of sign-in: get a challenge, have something sign it (the key on
// this device, a key from a recovery code, or a "more options" signer), and
// send it to the server, which sets the session cookie.

// After "sign out" we do not sign in silently again until the user asks to.
const SIGNED_OUT = 'fn_signed_out'

async function postJson (url, body = {}) {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'same-origin',
    body: JSON.stringify(body)
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(data.error ?? 'generic')
  return data
}

// sign(template) returns a signed event; mode is "signup", "login" or "external"
export async function signInWith (sign, { mode, name } = {}) {
  const { k1 } = await postJson('/api/auth/challenge')
  const event = await sign(authEventTemplate(k1))
  const user = await postJson('/api/auth/signin', { event, mode, name })
  try { window.localStorage.removeItem(SIGNED_OUT) } catch {}
  return user
}

export async function signOut () {
  try { window.localStorage.setItem(SIGNED_OUT, '1') } catch {}
  await postJson('/api/auth/signout')
}

export function signedOutOnPurpose () {
  try { return window.localStorage.getItem(SIGNED_OUT) === '1' } catch { return false }
}

// Sign in with the key on this device without asking, at most once per page
// load. Returns the user, or null when there is no key or the user signed out.
let silentAttempt = null
export function silentSignIn () {
  if (!silentAttempt) {
    silentAttempt = (async () => {
      if (signedOutOnPurpose()) return null
      const account = await loadAccount()
      if (!account) return null
      try {
        return await signInWith(signWithStoredKey, { mode: 'login' })
      } catch {
        return null
      }
    })()
  }
  return silentAttempt
}

// a path on this site to go back to after signing in
export function safeCallback (value) {
  const path = typeof value === 'string' ? value : '/'
  return path.startsWith('/') && !path.startsWith('//') && !path.startsWith('/\\') ? path : '/'
}
