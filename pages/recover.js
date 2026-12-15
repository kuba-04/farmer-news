import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/router'
import { useApolloClient } from '@apollo/client/react'
import { useTranslations } from 'next-intl'
import Button from 'react-bootstrap/Button'
import Form from 'react-bootstrap/Form'
import Layout from '@/components/layout'
import { keyStoreAvailable, saveAccount } from '@/lib/key-store'
import { safeCallback, signInWith } from '@/lib/sign-in'
import { withMessages } from '@/lib/page'
import styles from '@/components/auth.module.scss'

export const getStaticProps = withMessages()

// the words as typed, in a standard form: lower case, single spaces
function normalizeWords (value) {
  return value.toLowerCase().replace(/[^a-z\s]/g, ' ').trim().split(/\s+/).filter(Boolean).join(' ')
}

// /recover. Sign in on a new device with the 12-word recovery code. The key is
// made from the words in the browser and kept on this device afterwards.
export default function Recover () {
  const t = useTranslations('Recover')
  const tErr = useTranslations('Errors')
  const router = useRouter()
  const client = useApolloClient()
  const [code, setCode] = useState('')
  const [error, setError] = useState(null)
  const [busy, setBusy] = useState(false)
  const callback = safeCallback(router.query.callback)

  const onSubmit = async e => {
    e.preventDefault()
    setError(null)
    if (!keyStoreAvailable()) return setError('keyStoreUnavailable')
    const { privateKeyFromSeedWords, validateWords } = await import('nostr-tools/nip06')
    const words = normalizeWords(code)
    if (words.split(' ').length !== 12 || !validateWords(words)) return setError('recoveryCodeInvalid')
    setBusy(true)
    let secretKey
    try {
      const { finalizeEvent } = await import('nostr-tools/pure')
      secretKey = privateKeyFromSeedWords(words)
      const user = await signInWith(template => finalizeEvent(template, secretKey), { mode: 'login' })
      await saveAccount(secretKey, { name: user.name }).catch(err => console.error(err))
      await client.resetStore()
      await router.push(callback)
    } catch (err) {
      setError(tErr.has(err.message) ? err.message : 'signInFailed')
      setBusy(false)
    } finally {
      secretKey?.fill(0)
    }
  }

  return (
    <Layout title={t('heading')}>
      <div className={styles.box}>
        <h1 className='h4 mb-3'>{t('heading')}</h1>
        <p>{t('intro')}</p>
        <Form onSubmit={onSubmit} noValidate>
          <Form.Group className='mb-3' controlId='code'>
            <Form.Label>{t('code')}</Form.Label>
            <Form.Control
              as='textarea' rows={3} value={code} autoFocus
              autoComplete='off' autoCapitalize='none' autoCorrect='off' spellCheck={false}
              isInvalid={Boolean(error)} onChange={e => setCode(e.target.value)}
            />
            <Form.Control.Feedback type='invalid'>{error && tErr(error)}</Form.Control.Feedback>
          </Form.Group>
          <Button type='submit' disabled={busy || !code.trim()}>{busy ? t('signingIn') : t('submit')}</Button>
        </Form>
        <p className={`${styles.small} text-secondary mt-4`}>
          {t('noCode')} <Link href='/signup'>{t('createAccount')}</Link>
        </p>
      </div>
    </Layout>
  )
}
