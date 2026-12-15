import Link from 'next/link'
import { useRouter } from 'next/router'
import { useQuery } from '@apollo/client/react'
import { useTranslations } from 'next-intl'
import Layout from '@/components/layout'
import PostForm from '@/components/post-form'
import RequireMe from '@/components/require-me'
import { ITEM } from '@/fragments/items'
import { withMessages } from '@/lib/page'

export const getServerSideProps = withMessages()

export default function EditPost () {
  const t = useTranslations('Post')
  const tHome = useTranslations('Home')
  const tErr = useTranslations('Errors')
  const router = useRouter()
  const { data, loading, error } = useQuery(ITEM, { variables: { id: router.query.id } })
  const item = data?.item

  let body
  if (error) body = <p className='text-danger'>{tHome('error')}</p>
  else if (loading && !data) body = <p className='text-secondary'>{tHome('loading')}</p>
  else if (!item || item.parentId) body = <p>{tErr('notFound')}</p>
  else if (!item.editableUntil) body = <p>{tErr('editWindowPassed')}</p>
  else body = <PostForm item={item} />

  return (
    <Layout title={t('editHeading')}>
      <Link href={`/items/${router.query.id}`} className='d-inline-block mb-3 small'>← {t('backToPost')}</Link>
      <h1 className='h4 mb-3'>{t('editHeading')}</h1>
      <RequireMe>{() => body}</RequireMe>
    </Layout>
  )
}
