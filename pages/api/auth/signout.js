import { getStores } from '@/api/stores'
import { endSession } from '@/api/auth/session'
import { acceptJsonPost } from '@/api/auth/http'

// POST -> ends this browser's session
export default async function handler (req, res) {
  if (!acceptJsonPost(req, res)) return
  res.setHeader('Set-Cookie', await endSession(req, await getStores()))
  res.status(200).json({ ok: true })
}
