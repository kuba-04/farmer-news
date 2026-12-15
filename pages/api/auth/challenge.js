import { getStores } from '@/api/stores'
import { createChallenge } from '@/api/auth/sign-in'
import { acceptJsonPost } from '@/api/auth/http'

// POST -> { k1 }: a one-time challenge for the browser to sign
export default async function handler (req, res) {
  if (!acceptJsonPost(req, res)) return
  try {
    const k1 = await createChallenge(await getStores())
    res.status(200).json({ k1 })
  } catch (err) {
    // usually the database is missing the sign-in tables: run `npm run migrate:dev`
    console.error('[auth] could not create a sign-in challenge (are the migrations applied?)', err)
    res.status(500).json({ error: 'generic' })
  }
}
