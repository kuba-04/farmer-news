import { getStores } from '@/api/stores'
import { signIn } from '@/api/auth/sign-in'
import { startSession } from '@/api/auth/session'
import { AuthError } from '@/api/auth/verify'
import { acceptJsonPost } from '@/api/auth/http'
import { siteUrl } from '@/lib/auth-event'

// POST { event, mode, name? } -> { id, name, role, created } and a session cookie.
// See api/auth/sign-in.js for the modes.
export default async function handler (req, res) {
  if (!acceptJsonPost(req, res)) return
  const stores = await getStores()
  try {
    const { user, created } = await signIn(stores, req.body ?? {}, { siteUrl: siteUrl() })
    res.setHeader('Set-Cookie', await startSession(stores, user.id))
    res.status(200).json({ id: user.id, name: user.name, role: user.role, created })
  } catch (err) {
    if (err instanceof AuthError) return res.status(err.status).json({ error: err.code })
    console.error('[auth] sign-in failed', err)
    res.status(500).json({ error: 'generic' })
  }
}
