import { useEffect } from 'react'
import { useRouter } from 'next/router'
import { useQuery } from '@apollo/client/react'
import { ME } from '@/fragments/users'
import { silentSignIn } from '@/lib/sign-in'

// Shows children only to a signed-in user; others are sent to sign in and
// come back here afterwards.
export default function RequireMe ({ children }) {
  const router = useRouter()
  const { data, loading } = useQuery(ME)
  const signedOut = !loading && !data?.me

  // try the key on this device first; the header refetches "me" if it works
  useEffect(() => {
    if (!signedOut || !router.isReady) return
    let active = true
    silentSignIn().then(user => {
      if (active && !user) router.replace({ pathname: '/login', query: { callback: router.asPath } })
    })
    return () => { active = false }
  }, [signedOut, router])

  if (!data?.me) return null
  return children(data.me)
}
