import { useEffect, useState } from 'react'
import Head from 'next/head'
import Link from 'next/link'
import { useRouter } from 'next/router'
import { useApolloClient, useQuery } from '@apollo/client/react'
import { useTranslations, useFormatter, useNow } from 'next-intl'
import Container from 'react-bootstrap/Container'
import { ME } from '@/fragments/users'
import { CATEGORIES } from '@/lib/categories'
import { signOut, silentSignIn } from '@/lib/sign-in'
import styles from './layout.module.scss'

export default function Layout ({ children, title }) {
  const t = useTranslations('Header')
  const tMeta = useTranslations('Meta')
  return (
    <>
      <Head>
        <title>{title ? `${title} · ${tMeta('title')}` : tMeta('title')}</title>
        <meta name='description' content={tMeta('description')} />
        <meta name='viewport' content='width=device-width, initial-scale=1' />
      </Head>
      <Header t={t} />
      <Categories />
      <Container as='main' className={styles.main}>
        {children}
      </Container>
      <Footer />
    </>
  )
}

function Header ({ t }) {
  const router = useRouter()
  const otherLocale = router.locale === 'en' ? 'pl' : 'en'
  // a static page is rendered without its query, so keep it off until the
  // router is ready, or the first render would not match the server's HTML
  const here = router.isReady ? router.asPath : router.asPath.split('?')[0]
  return (
    <header className={styles.header}>
      <Container className={styles.headerInner}>
        <Link href='/' className={styles.brand}>
          <span className={styles.logo} aria-hidden='true'>🌾</span>
          Farmer News
        </Link>
        <span className={styles.tagline}>{t('tagline')}</span>
        <nav className={styles.nav}>
          <Link href='/'>{t('hot')}</Link>
          <Link href='/new'>{t('new')}</Link>
          <Link href='/top'>{t('top')}</Link>
        </nav>
        <div className={styles.right}>
          <Link href='/post' className={styles.post}>{t('post')}</Link>
          <Me />
          <Link href={here} locale={otherLocale} className={styles.lang}>
            {t('switchLanguage')}
          </Link>
        </div>
      </Container>
    </header>
  )
}

const AUTH_PAGES = ['/login', '/signup', '/recover']

function Me () {
  const t = useTranslations('Header')
  const router = useRouter()
  const client = useApolloClient()
  const { data, loading } = useQuery(ME)
  const me = data?.me
  const [trying, setTrying] = useState(true)

  // signed out but this device keeps a key: sign in without asking
  useEffect(() => {
    if (loading) return
    if (me || AUTH_PAGES.includes(router.pathname)) {
      setTrying(false)
      return
    }
    let active = true
    silentSignIn().then(async user => {
      if (user) await client.refetchQueries({ include: 'active' })
      if (active) setTrying(false)
    })
    return () => { active = false }
  }, [loading, me, router.pathname, client])

  if (!me) {
    if (AUTH_PAGES.includes(router.pathname) || trying) return null
    return <Link href={{ pathname: '/login', query: { callback: router.asPath } }} className={styles.login}>{t('login')}</Link>
  }

  const logout = async () => {
    await signOut()
    await client.clearStore()
    await client.refetchQueries({ include: 'active' })
  }

  return (
    <span className={styles.me}>
      <span className={styles.name}>{me.name}</span>
      <button type='button' className={styles.logout} onClick={logout}>{t('logout')}</button>
    </span>
  )
}

function Categories () {
  const t = useTranslations('Categories')
  const router = useRouter()
  return (
    <nav className={styles.categories} aria-label={t('label')}>
      <Container className={styles.categoriesInner}>
        {CATEGORIES.map(c => (
          <Link key={c} href={`/c/${c}`} className={router.query.category === c && router.pathname === '/c/[category]' ? styles.activeCategory : undefined}>
            {t(c)}
          </Link>
        ))}
      </Container>
    </nav>
  )
}

function Footer () {
  const t = useTranslations('Footer')
  const format = useFormatter()
  const now = useNow({ updateInterval: 60 * 60 * 1000 })
  return (
    <footer className={styles.footer}>
      <Container>
        <p>{t('about')}</p>
        <p className={styles.muted} suppressHydrationWarning>
          {t('today', { date: format.dateTime(now, { dateStyle: 'full' }) })}
        </p>
      </Container>
    </footer>
  )
}
