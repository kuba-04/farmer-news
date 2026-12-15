import models from '@/api/models'
import { devCookie, devLoginEnabled, devPubkey } from '@/lib/dev-auth'
import { validateName } from '@/lib/validate'

// TEMPORARY: POST { name } signs in as that user (created if new);
// DELETE signs out. See lib/dev-auth.js.
export default async function handler (req, res) {
  if (!devLoginEnabled()) return res.status(404).end()

  // only same-origin JSON requests, so other sites cannot sign a visitor in
  if (req.method !== 'DELETE' && !req.headers['content-type']?.startsWith('application/json')) {
    return res.status(415).json({ error: 'json only' })
  }

  if (req.method === 'DELETE') {
    res.setHeader('Set-Cookie', devCookie('', 0))
    return res.status(200).json({ ok: true })
  }
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST, DELETE')
    return res.status(405).end()
  }

  const { value: name, error } = validateName(req.body?.name)
  if (error) return res.status(400).json({ error })

  const role = req.body?.role === 'FARMER' ? 'FARMER' : 'MEMBER'
  let user = await models.user.findUnique({ where: { name } })
  if (!user) {
    user = await models.user.create({ data: { name, role, nostrPubkey: devPubkey(name) } })
  }
  res.setHeader('Set-Cookie', devCookie(user.id, 60 * 60 * 24 * 30))
  return res.status(200).json({ id: user.id, name: user.name, role: user.role })
}
