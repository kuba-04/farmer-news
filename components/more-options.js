import { useState } from 'react'
import { useTranslations } from 'next-intl'
import Alert from 'react-bootstrap/Alert'
import Button from 'react-bootstrap/Button'
import Form from 'react-bootstrap/Form'
import { signInWith } from '@/lib/sign-in'
import styles from './auth.module.scss'

// "More options" on /login for people who already have a Nostr key: a NIP-07
// browser extension or a NIP-46 remote signer. Adapted from stacker.news
// components/nostr-auth.js (MIT; see THIRD_PARTY_NOTICES.md), using nostr-tools
// instead of NDK. The key never reaches farmer.news; the signer signs the
// sign-in challenge.

function httpUrl (value) {
  try {
    const url = new URL(value)
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.href : null
  } catch {
    return null
  }
}

export default function MoreOptions ({ onSignedIn }) {
  const t = useTranslations('MoreOptions')
  const tErr = useTranslations('Errors')
  const [error, setError] = useState(null)
  const [busy, setBusy] = useState(false)
  const [authUrl, setAuthUrl] = useState(null)
  const [token, setToken] = useState('')

  const fail = err => {
    console.error(err)
    setError(tErr.has(err?.message) ? err.message : 'signInFailed')
    setBusy(false)
    setAuthUrl(null)
  }

  const withExtension = async () => {
    setError(null)
    if (!window.nostr?.signEvent) return setError('noExtension')
    setBusy(true)
    try {
      const user = await signInWith(template => window.nostr.signEvent(template), { mode: 'external' })
      await onSignedIn(user)
    } catch (err) {
      fail(err)
    }
  }

  const withBunker = async e => {
    e.preventDefault()
    setError(null)
    setBusy(true)
    let signer
    try {
      const { BunkerSigner, parseBunkerInput } = await import('nostr-tools/nip46')
      const { generateSecretKey } = await import('nostr-tools/pure')
      const pointer = await parseBunkerInput(token.trim())
      if (!pointer) throw new Error('bunkerInvalid')
      signer = BunkerSigner.fromBunker(generateSecretKey(), pointer, {
        onauth: url => setAuthUrl(httpUrl(url))
      })
      await signer.connect()
      const user = await signInWith(template => signer.signEvent(template), { mode: 'external' })
      await onSignedIn(user)
    } catch (err) {
      fail(err)
    } finally {
      signer?.close().catch(() => {})
    }
  }

  return (
    <div className={styles.small}>
      <p className='text-secondary'>{t('intro')}</p>
      {error && <Alert variant='danger' className='py-2'>{tErr(error)}</Alert>}
      <Button variant='outline-secondary' className='w-100' disabled={busy} onClick={withExtension}>
        {t('extension')}
      </Button>
      <div className='text-center text-secondary my-2'>{t('or')}</div>
      <Form onSubmit={withBunker}>
        <Form.Group controlId='bunker'>
          <Form.Label>{t('bunker')}</Form.Label>
          <Form.Control
            value={token} onChange={e => setToken(e.target.value)}
            placeholder={t('bunkerPlaceholder')} autoComplete='off' spellCheck={false}
          />
        </Form.Group>
        <Button type='submit' variant='outline-secondary' className='w-100 mt-2' disabled={busy || !token.trim()}>
          {t('bunkerSubmit')}
        </Button>
      </Form>
      {busy && authUrl && (
        <Alert variant='info' className='mt-3 py-2'>
          {t('waiting')}{' '}
          <a href={authUrl} target='_blank' rel='noopener noreferrer'>{t('openSigner')}</a>
        </Alert>
      )}
    </div>
  )
}
