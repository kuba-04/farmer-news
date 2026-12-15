import { useState } from 'react'
import { useRouter } from 'next/router'
import { useApolloClient } from '@apollo/client/react'
import { useTranslations } from 'next-intl'
import Alert from 'react-bootstrap/Alert'
import Button from 'react-bootstrap/Button'
import Form from 'react-bootstrap/Form'
import Layout from '@/components/layout'
import { devLoginEnabled } from '@/lib/dev-auth'
import { withMessages } from '@/lib/page'

// TEMPORARY sign-in by name for development (see lib/dev-auth.js). Replaced by
// the browser-key sign-in in the "Accounts and sign-in" milestone.
export const getServerSideProps = withMessages(() => {
  if (!devLoginEnabled()) return { notFound: true }
  return { props: {} }
})

function safeCallback (value) {
  const path = typeof value === 'string' ? value : '/'
  return path.startsWith('/') && !path.startsWith('//') ? path : '/'
}

export default function Login () {
  const t = useTranslations('Login')
  const tErr = useTranslations('Errors')
  const router = useRouter()
  const client = useApolloClient()
  const [name, setName] = useState('')
  const [farmer, setFarmer] = useState(false)
  const [error, setError] = useState(null)
  const [loading, setLoading] = useState(false)

  const onSubmit = async e => {
    e.preventDefault()
    setError(null)
    setLoading(true)
    try {
      const res = await fetch('/api/dev-login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, role: farmer ? 'FARMER' : 'MEMBER' })
      })
      const body = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(body.error ?? 'generic')
      await client.resetStore()
      router.push(safeCallback(router.query.callback))
    } catch (err) {
      setError(tErr.has(err.message) ? err.message : 'generic')
      setLoading(false)
    }
  }

  return (
    <Layout title={t('heading')}>
      <h1 className='h4 mb-3'>{t('heading')}</h1>
      <Alert variant='warning' className='small'>{t('devNotice')}</Alert>
      <Form onSubmit={onSubmit} style={{ maxWidth: '24rem' }}>
        <Form.Group className='mb-3' controlId='name'>
          <Form.Label>{t('name')}</Form.Label>
          <Form.Control value={name} autoFocus autoComplete='username' isInvalid={Boolean(error)} onChange={e => setName(e.target.value)} />
          <Form.Text>{t('nameHint')}</Form.Text>
          <Form.Control.Feedback type='invalid'>{error && tErr(error)}</Form.Control.Feedback>
        </Form.Group>
        <Form.Check className='mb-3' id='farmer' label={t('farmer')} checked={farmer} onChange={e => setFarmer(e.target.checked)} />
        <Button type='submit' disabled={loading || !name.trim()}>{t('submit')}</Button>
      </Form>
    </Layout>
  )
}
