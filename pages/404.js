import Link from 'next/link'
import { useTranslations } from 'next-intl'
import Layout from '@/components/layout'
import { withMessages } from '@/lib/page'

export const getStaticProps = withMessages()

export default function NotFound () {
  const t = useTranslations('NotFound')
  return (
    <Layout>
      <h1 className='h4'>{t('title')}</h1>
      <Link href='/'>{t('back')}</Link>
    </Layout>
  )
}
