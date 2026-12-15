import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/router'
import { useApolloClient, useQuery } from '@apollo/client/react'
import { useTranslations } from 'next-intl'
import Alert from 'react-bootstrap/Alert'
import Button from 'react-bootstrap/Button'
import Layout from '@/components/layout'
import MoreOptions from '@/components/more-options'
import { ME } from '@/fragments/users'
import { forgetAccount, loadAccount, signWithStoredKey } from '@/lib/key-store'
import { safeCallback, signedOutOnPurpose, signInWith } from '@/lib/sign-in'
import { withMessages } from '@/lib/page'
import styles from '@/components/auth.module.scss'

export const getStaticProps = withMessages()

// /login. With an account kept on this device: sign in with it (at once,
// unless the user signed out on purpose). Without one: create an account or
// sign in with a recovery code. "More options" is for existing Nostr users.
export default function Login () {
  const t = useTranslations('Login')
  const tErr = useTranslations('Errors')
  const router = useRouter()
  const client = useApolloClient()
  const { data } = useQuery(ME)
  const [account, setAccount] = useState(undefined)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const [notice, setNotice] = useState(null)
  const [more, setMore] = useState(false)
  const callback = safeCallback(router.query.callback)
  const query = router.query.callback ? { callback } : {}

  const done = useCallback(async () => {
    await client.resetStore()
    await router.push(callback)
  }, [client, router, callback])

  const continueAs = useCallback(async () => {
    setError(null)
    setBusy(true)
    try {
      await signInWith(signWithStoredKey, { mode: 'login' })
      await done()
    } catch (err) {
      setError(tErr.has(err.message) ? err.message : 'signInFailed')
      setBusy(false)
    }
  }, [done, tErr])

  useEffect(() => {
    let active = true
    loadAccount().then(a => {
      if (!active) return
      setAccount(a)
      if (a && !signedOutOnPurpose() && router.isReady) continueAs()
    })
    return () => { active = false }
  }, [router.isReady])

  const forget = async () => {
    if (!window.confirm(t('forgetConfirm'))) return
    await forgetAccount()
    setAccount(null)
    setError(null)
    setNotice(t('forgotten'))
  }

  const me = data?.me
  return (
    <Layout title={t('heading')}>
      <div className={styles.box}>
        <h1 className='h4 mb-3'>{t('heading')}</h1>
        {notice && <Alert variant='success' className='py-2'>{notice}</Alert>}
        {error && <Alert variant='danger' className='py-2'>{tErr(error)}</Alert>}

        {me && !busy
          ? (
            <p>{t('alreadySignedIn', { name: me.name })} <Link href='/'>{t('home')}</Link></p>
            )
          : account
            ? (
              <div className={styles.choice}>
                <Button size='lg' className='w-100' disabled={busy} onClick={continueAs}>
                  {busy ? t('signingIn') : t('continueAs', { name: account.name })}
                </Button>
                <p className={`${styles.small} text-secondary mt-2 mb-0`}>
                  {t('notYou')}{' '}
                  <button type='button' className={styles.linkButton} onClick={forget}>{t('forget')}</button>
                </p>
              </div>
              )
            : account === null && (
              <>
                <div className={styles.choice}>
                  <p className='mb-2'>{t('newHere')}</p>
                  <Link href={{ pathname: '/signup', query }} className='btn btn-primary btn-lg w-100'>{t('createAccount')}</Link>
                </div>
                <div className={styles.choice}>
                  <p className='mb-2'>{t('haveAccount')}</p>
                  <Link href={{ pathname: '/recover', query }} className='btn btn-outline-primary w-100'>{t('useRecoveryCode')}</Link>
                </div>
              </>
            )}

        {!me && account !== undefined && (
          <div className={`${styles.choice} ${styles.small}`}>
            <button type='button' className={styles.linkButton} onClick={() => setMore(m => !m)} aria-expanded={more}>
              {more ? t('fewerOptions') : t('moreOptions')}
            </button>
            {more && <div className='mt-3'><MoreOptions onSignedIn={done} /></div>}
          </div>
        )}
      </div>
    </Layout>
  )
}
