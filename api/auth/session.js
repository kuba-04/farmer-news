import { createHash, randomBytes } from 'node:crypto'

// Session cookies. The cookie holds a random token; the database stores only
// its SHA-256 hash (api/stores AuthStore).
export const SESSION_COOKIE = 'fn_session'
export const SESSION_DAYS = 90
export const CHALLENGE_SECONDS = 10 * 60

export const newToken = () => randomBytes(32).toString('base64url')
export const hashToken = token => createHash('sha256').update(token).digest('hex')
export const newChallenge = () => randomBytes(32).toString('hex')

export function readCookie (req, name) {
  const header = req.headers?.cookie
  if (!header) return null
  for (const part of header.split(';')) {
    const i = part.indexOf('=')
    if (i > 0 && part.slice(0, i).trim() === name) return decodeURIComponent(part.slice(i + 1).trim())
  }
  return null
}

export function sessionCookie (token, maxAgeSeconds) {
  const secure = process.env.NODE_ENV === 'production' ? '; Secure' : ''
  return `${SESSION_COOKIE}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAgeSeconds}${secure}`
}

export const clearSessionCookie = () => sessionCookie('', 0)

// start a session for the user; returns the Set-Cookie value
export async function startSession (stores, userId, now = new Date()) {
  const token = newToken()
  const expiresAt = new Date(now.getTime() + SESSION_DAYS * 24 * 3600 * 1000)
  await stores.auth.createSession({ tokenHash: hashToken(token), userId, expiresAt })
  return sessionCookie(token, SESSION_DAYS * 24 * 3600)
}

// the signed-in user for this request, or null
export async function getMe (req, stores) {
  const token = readCookie(req, SESSION_COOKIE)
  if (!token || token.length > 100) return null
  const session = await stores.auth.getSession(hashToken(token))
  if (!session) return null
  return stores.users.get(session.userId)
}

export async function endSession (req, stores) {
  const token = readCookie(req, SESSION_COOKIE)
  if (token && token.length <= 100) await stores.auth.deleteSession(hashToken(token))
  return clearSessionCookie()
}
