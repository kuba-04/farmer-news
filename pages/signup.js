import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/router'
import { useApolloClient } from '@apollo/client/react'
import { useTranslations } from 'next-intl'
import Alert from 'react-bootstrap/Alert'
import Button from 'react-bootstrap/Button'
import Form from 'react-bootstrap/Form'
import Layout from '@/components/layout'
import RecoveryCode from '@/components/recovery-code'
import { keyStoreAvailable, saveAccount } from '@/lib/key-store'
import { safeCallback, signInWith } from '@/lib/sign-in'
import { validateName } from '@/lib/validate'
import { withMessages } from '@/lib/page'
import styles from '@/components/auth.module.scss'

export const getStaticProps = withMessages()

// /signup. The browser makes the account key from a fresh 12-word recovery
// code (NIP-06), signs a challenge to create the account, keeps the key on
// this device (lib/key-store.js) and shows the code once. The server only ever
// gets the public key.
export default function Signup () {
  const t = useTranslations('Signup')
  const tErr = useTranslations('Errors')
  const router = useRouter()
  const client = useApolloClient()
  const [name, setName] = useState('')
  const [error, setError] = useState(null)
  const [busy, setBusy] = useState(false)
  const [created, setCreated] = useState(null)
  const [confirmed, setConfirmed] = useState(false)
  const callback = safeCallback(router.query.callback)

  const onSubmit = async e => {
    e.preventDefault()
    setError(null)
    const { value, error: invalid } = validateName(name)
    if (invalid) return setError(invalid)
    if (!keyStoreAvailable()) return setError('keyStoreUnavailable')
    setBusy(true)
    let secretKey
    try {
      const { generateSeedWords, privateKeyFromSeedWords } = await import('nostr-tools/nip06')
      const { finalizeEvent } = await import('nostr-tools/pure')
      const words = generateSeedWords()
      secretKey = privateKeyFromSeedWords(words)
      const user = await signInWith(template => finalizeEvent(template, secretKey), { mode: 'signup', name: value })
      let stored = true
      try {
        await saveAccount(secretKey, { name: user.name })
      } catch (err) {
        console.error(err)
        stored = false
      }
      setCreated({ words, name: user.name, stored })
    } catch (err) {
      setError(tErr.has(err.message) ? err.message : 'generic')
    } finally {
      secretKey?.fill(0)
      setBusy(false)
    }
  }

  const finish = async () => {
    await client.resetStore()
    await router.push(callback)
  }

  if (created) {
    return (
      <Layout title={t('codeHeading')}>
        <div className={styles.box}>
          <h1 className='h4 mb-3'>{t('codeHeading')}</h1>
          <p>{t('codeIntro')}</p>
          <Alert variant='warning' className='py-2'>{t('codeWarning')}</Alert>
          {!created.stored && <Alert variant='danger' className='py-2'>{t('notStored')}</Alert>}
          <RecoveryCode words={created.words} name={created.name} />
          <Form.Check
            id='saved' className='mb-3' label={t('confirm')}
            checked={confirmed} onChange={e => setConfirmed(e.target.checked)}
          />
          <Button disabled={!confirmed} onClick={finish}>{t('done')}</Button>
        </div>
      </Layout>
    )
  }

  return (
    <Layout title={t('heading')}>
      <div className={styles.box}>
        <h1 className='h4 mb-3'>{t('heading')}</h1>
        <p>{t('intro')}</p>
        <Form onSubmit={onSubmit} noValidate>
          <Form.Group className='mb-3' controlId='name'>
            <Form.Label>{t('name')}</Form.Label>
            <Form.Control
              value={name} autoFocus autoComplete='username' maxLength={32}
              isInvalid={Boolean(error)} onChange={e => setName(e.target.value)}
            />
            <Form.Text>{t('nameHint')}</Form.Text>
            <Form.Control.Feedback type='invalid'>{error && tErr(error)}</Form.Control.Feedback>
          </Form.Group>
          <Button type='submit' disabled={busy || !name.trim()}>{busy ? t('creating') : t('submit')}</Button>
        </Form>
        <p className={`${styles.small} mt-4`}>
          <Link href={{ pathname: '/login', query: router.query.callback ? { callback } : {} }}>{t('haveAccount')}</Link>
        </p>
      </div>
    </Layout>
  )
}
