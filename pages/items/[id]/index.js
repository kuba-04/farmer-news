import Link from 'next/link'
import { useRouter } from 'next/router'
import { useMutation, useQuery } from '@apollo/client/react'
import { useTranslations, useNow } from 'next-intl'
import Layout from '@/components/layout'
import ItemMeta from '@/components/item-meta'
import Comment from '@/components/comment'
import ReplyForm from '@/components/reply-form'
import Text from '@/components/text'
import Upvote from '@/components/upvote'
import { DELETE_ITEM, ITEM } from '@/fragments/items'
import { ME } from '@/fragments/users'
import { buildCommentTree } from '@/lib/comments'
import { hostname } from '@/lib/url'
import { withMessages } from '@/lib/page'
import styles from '@/components/item-page.module.scss'

export const getServerSideProps = withMessages()

const SORTS = ['HOT', 'NEW', 'TOP']

// The page of a post, or of a single reply with the replies under it
// (reached from "more replies" and from a reply's time link).
export default function ItemPage () {
  const router = useRouter()
  const t = useTranslations('Item')
  const tHome = useTranslations('Home')
  const sort = SORTS.includes(String(router.query.sort).toUpperCase()) ? String(router.query.sort).toUpperCase() : 'HOT'
  const { data, loading, error } = useQuery(ITEM, { variables: { id: router.query.id, sort } })
  const { data: meData } = useQuery(ME)

  let body
  let title
  if (error && !data) body = <p className='text-danger'>{tHome('error')}</p>
  else if (loading && !data) body = <p className='text-secondary'>{tHome('loading')}</p>
  else if (!data?.item) body = <p>{t('notFound')}</p>
  else {
    const { item } = data
    const tree = buildCommentTree(item.id, item.comments)
    const isComment = Boolean(item.parentId)
    title = isComment ? item.root?.title : item.title
    body = (
      <article>
        {isComment
          ? <CommentContext item={item} tree={tree} />
          : <PostBody item={item} />}
        {!isComment && (
          <section className='mt-4'>
            <div className={styles.repliesHead}>
              <h2 className='h6 mb-0'>{t('replies')} ({item.ncomments})</h2>
              {item.ncomments > 1 && <SortLinks sort={sort} />}
            </div>
            {!item.deleted && (meData?.me
              ? <ReplyForm parentId={item.id} />
              : <SignInToReply />)}
            {tree.length === 0
              ? <p className='text-secondary mt-2'>{t('noReplies')}</p>
              : tree.map(c => <Comment key={c.id} comment={c} />)}
          </section>
        )}
      </article>
    )
  }

  return (
    <Layout title={title}>
      <Link href='/' className='d-inline-block mb-3 small'>← {t('back')}</Link>
      {body}
    </Layout>
  )
}

function PostBody ({ item }) {
  const t = useTranslations('Item')
  const router = useRouter()
  const now = useNow({ updateInterval: 60 * 1000 })
  const [deleteItem] = useMutation(DELETE_ITEM)
  const canEdit = item.editableUntil && new Date(item.editableUntil) > now

  if (item.deleted) return <p className='fst-italic text-secondary'>{t('deletedPost')}</p>

  const onDelete = async () => {
    if (!window.confirm(t('deleteConfirm'))) return
    await deleteItem({ variables: { id: item.id } }).catch(() => {})
    router.push('/')
  }

  return (
    <>
      <div className={styles.titleRow}>
        <Upvote item={item} />
        <h1 className='h4 mb-1'>
          {item.url
            ? <a href={item.url} target='_blank' rel='noopener noreferrer nofollow'>{item.title}</a>
            : item.title}
          {item.url && hostname(item.url) && <small className='text-secondary ms-2 fs-6'>({hostname(item.url)})</small>}
        </h1>
      </div>
      <ItemMeta item={item} showComments={false}>
        {canEdit && <>{' · '}<Link href={`/items/${item.id}/edit`}>{t('edit')}</Link></>}
        {item.mine && <>{' · '}<button type='button' className={styles.linkButton} onClick={onDelete}>{t('delete')}</button></>}
      </ItemMeta>
      {item.text && <Text className='mt-3'>{item.text}</Text>}
    </>
  )
}

function CommentContext ({ item, tree }) {
  const t = useTranslations('Item')
  return (
    <>
      <p className='small text-secondary mb-1'>
        {item.root && (
          <>
            {t('replyIn')} <Link href={`/items/${item.root.id}`}>{item.root.title ?? t('deletedPost')}</Link>
          </>
        )}
        {item.parentId !== item.rootId && (
          <>
            {' · '}
            <Link href={`/items/${item.parentId}`}>{t('parent')}</Link>
          </>
        )}
      </p>
      <Comment comment={{ ...item, replies: tree }} />
    </>
  )
}

function SortLinks ({ sort }) {
  const t = useTranslations('Header')
  const router = useRouter()
  return (
    <nav className={styles.sorts}>
      {SORTS.map(s => (
        <Link
          key={s}
          href={{ pathname: router.pathname, query: { ...router.query, sort: s.toLowerCase() } }}
          replace
          scroll={false}
          className={s === sort ? styles.active : undefined}
        >
          {t(s.toLowerCase())}
        </Link>
      ))}
    </nav>
  )
}

function SignInToReply () {
  const t = useTranslations('Item')
  const router = useRouter()
  return (
    <p className='mt-2 small'>
      <Link href={{ pathname: '/login', query: { callback: router.asPath } }}>{t('signInToReply')}</Link>
    </p>
  )
}
