import Head from 'next/head'
import Link from 'next/link'
import { useRouter } from 'next/router'
import { useTranslations, useFormatter, useNow } from 'next-intl'
import Container from 'react-bootstrap/Container'
import styles from './layout.module.scss'

export default function Layout ({ children }) {
  const t = useTranslations('Header')
  const tMeta = useTranslations('Meta')
  return (
    <>
      <Head>
        <title>{tMeta('title')}</title>
        <meta name='description' content={tMeta('description')} />
        <meta name='viewport' content='width=device-width, initial-scale=1' />
      </Head>
      <Header t={t} />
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
          <Link href={router.asPath} locale={otherLocale} className={styles.lang}>
            {t('switchLanguage')}
          </Link>
        </div>
      </Container>
    </header>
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
