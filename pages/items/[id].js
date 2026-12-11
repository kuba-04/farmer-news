import Link from 'next/link'
import { useRouter } from 'next/router'
import { useQuery } from '@apollo/client/react'
import { useTranslations } from 'next-intl'
import Layout from '@/components/layout'
import ItemMeta from '@/components/item-meta'
import Comment from '@/components/comment'
import { ITEM } from '@/fragments/items'
import { buildCommentTree } from '@/lib/comments'
import { hostname } from '@/lib/url'
import { withMessages } from '@/lib/page'

export const getServerSideProps = withMessages()

export default function ItemPage () {
  const router = useRouter()
  const t = useTranslations('Item')
  const tHome = useTranslations('Home')
  const { data, loading, error } = useQuery(ITEM, { variables: { id: router.query.id } })

  let body
  if (error) body = <p className='text-danger'>{tHome('error')}</p>
  else if (loading && !data) body = <p className='text-secondary'>{tHome('loading')}</p>
  else if (!data?.item) body = <p>{t('notFound')}</p>
  else {
    const { item } = data
    const tree = buildCommentTree(item.id, item.comments)
    body = (
      <article>
        <h1 className='h4 mb-1'>
          {item.url
            ? <a href={item.url} target='_blank' rel='noopener noreferrer nofollow'>{item.title}</a>
            : item.title}
          {item.url && hostname(item.url) && <small className='text-secondary ms-2 fs-6'>({hostname(item.url)})</small>}
        </h1>
        <ItemMeta item={item} showComments={false} />
        {item.text && <p className='mt-3' style={{ whiteSpace: 'pre-wrap' }}>{item.text}</p>}
        <h2 className='h6 mt-4 mb-0'>{t('replies')} ({item.ncomments})</h2>
        {tree.length === 0
          ? <p className='text-secondary mt-2'>{t('noReplies')}</p>
          : tree.map(c => <Comment key={c.id} comment={c} />)}
      </article>
    )
  }

  return (
    <Layout>
      <Link href='/' className='d-inline-block mb-3 small'>← {t('back')}</Link>
      {body}
    </Layout>
  )
}
