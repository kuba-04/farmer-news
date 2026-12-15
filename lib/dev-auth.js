import { createHash } from 'node:crypto'

// TEMPORARY sign-in for development, until real sign-in arrives in the
// "Accounts and sign-in" milestone. Anyone can sign in as any name, so it is
// off in production unless DEV_LOGIN=true is set on purpose (e.g. a test server).
export const DEV_COOKIE = 'fn_dev_user'

export function devLoginEnabled () {
  if (process.env.DEV_LOGIN === 'false') return false
  return process.env.NODE_ENV !== 'production' || process.env.DEV_LOGIN === 'true'
}

// Fake public key derived from the name. It is not a real Nostr key; it only
// fills the required column and marks the account as a dev account.
export function devPubkey (name) {
  return createHash('sha256').update(`farmer.news dev:${name.toLowerCase()}`).digest('hex')
}

export function readCookie (req, name) {
  const header = req.headers?.cookie
  if (!header) return null
  for (const part of header.split(';')) {
    const i = part.indexOf('=')
    if (i > 0 && part.slice(0, i).trim() === name) return decodeURIComponent(part.slice(i + 1).trim())
  }
  return null
}

export async function getDevUser (req, models) {
  if (!devLoginEnabled()) return null
  const id = Number(readCookie(req, DEV_COOKIE))
  if (!Number.isSafeInteger(id) || id <= 0) return null
  return models.user.findUnique({ where: { id } })
}

export function devCookie (value, maxAge) {
  return `${DEV_COOKIE}=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}`
}
