import { ApolloServer } from '@apollo/server'
import { startServerAndCreateNextHandler } from '@as-integrations/next'
import { ApolloServerPluginLandingPageDisabled } from '@apollo/server/plugin/disabled'
import schema from '@/api/schema'
import { getStores } from '@/api/stores'
import { getMe } from '@/api/auth/session'

const apolloServer = new ApolloServer({
  schema,
  introspection: process.env.NODE_ENV !== 'production',
  plugins: [ApolloServerPluginLandingPageDisabled()]
})

const apolloHandler = startServerAndCreateNextHandler(apolloServer, {
  context: async (req, res) => {
    const stores = await getStores()
    const me = await getMe(req, stores)
    return { stores, me, headers: req.headers }
  }
})

// Reject GET requests with non-standard Content-Type headers to block
// cross-site timing attacks that skip CORS preflight (from stacker.news, MIT;
// see THIRD_PARTY_NOTICES.md).
export default function protectedContentTypeHandler (req, res) {
  const invalidGetContentType = req.method === 'GET' &&
    req.rawHeaders.some((name, i, headers) =>
      i % 2 === 0 &&
      name.toLowerCase() === 'content-type' &&
      headers[i + 1]
        .split(',')
        .some(value => value.split(';', 1)[0].trim().toLowerCase() !== 'application/json')
    )

  if (invalidGetContentType) {
    return res.status(400).json({ error: 'Invalid Content-Type' })
  }
  return apolloHandler(req, res)
}
