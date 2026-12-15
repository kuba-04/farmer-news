import { ApolloClient, HttpLink, InMemoryCache } from '@apollo/client'

let client

function createClient () {
  return new ApolloClient({
    ssrMode: typeof window === 'undefined',
    link: new HttpLink({ uri: '/api/graphql', credentials: 'same-origin' }),
    cache: new InMemoryCache({
      typePolicies: {
        Query: {
          fields: {
            // one list per sort and category; "more" pages are appended
            items: {
              keyArgs: ['sort', 'category'],
              merge (existing, incoming, { args }) {
                if (!existing || !args?.cursor) return incoming
                return { ...incoming, items: [...existing.items, ...incoming.items] }
              }
            }
          }
        }
      }
    })
  })
}

// one client per browser session; a fresh one per server render
export default function getApolloClient () {
  if (typeof window === 'undefined') return createClient()
  if (!client) client = createClient()
  return client
}
