// Sign-in endpoints accept only same-origin JSON POSTs: a JSON content type
// makes the browser ask first (CORS preflight), so other sites cannot call them.
export function acceptJsonPost (req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST')
    res.status(405).json({ error: 'generic' })
    return false
  }
  if (!req.headers['content-type']?.startsWith('application/json')) {
    res.status(415).json({ error: 'generic' })
    return false
  }
  res.setHeader('Cache-Control', 'no-store')
  return true
}
