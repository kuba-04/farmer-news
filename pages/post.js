import { useRouter } from 'next/router'
import { useTranslations } from 'next-intl'
import Layout from '@/components/layout'
import PostForm from '@/components/post-form'
import RequireMe from '@/components/require-me'
import { isCategory } from '@/lib/categories'
import { withMessages } from '@/lib/page'

export const getStaticProps = withMessages()

export default function NewPost () {
  const t = useTranslations('Post')
  const router = useRouter()
  const category = isCategory(router.query.category) ? router.query.category : undefined
  return (
    <Layout title={t('newHeading')}>
      <h1 className='h4 mb-3'>{t('newHeading')}</h1>
      <RequireMe>
        {() => <PostForm key={category} defaultCategory={category} />}
      </RequireMe>
    </Layout>
  )
}
