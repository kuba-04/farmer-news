import { useEffect } from 'react'
import { useRouter } from 'next/router'
import { useQuery } from '@apollo/client/react'
import { ME } from '@/fragments/users'

// Shows children only to a signed-in user; others are sent to sign in and
// come back here afterwards.
export default function RequireMe ({ children }) {
  const router = useRouter()
  const { data, loading } = useQuery(ME)
  const signedOut = !loading && !data?.me

  useEffect(() => {
    if (signedOut && router.isReady) {
      router.replace({ pathname: '/login', query: { callback: router.asPath } })
    }
  }, [signedOut, router])

  if (!data?.me) return null
  return children(data.me)
}
