import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/router'
import { useMutation, useQuery } from '@apollo/client/react'
import { useTranslations, useFormatter, useNow } from 'next-intl'
import Text from '@/components/text'
import Upvote from '@/components/upvote'
import FarmerBadge from '@/components/farmer-badge'
import ReplyForm from '@/components/reply-form'
import { DELETE_ITEM } from '@/fragments/items'
import { ME } from '@/fragments/users'
import styles from './comment.module.scss'

// One reply and the replies under it, adapted from stacker.news's comment component
// (MIT; see THIRD_PARTY_NOTICES.md):
// collapse, upvote, reply, edit for 10 minutes, delete, and a link to the
// reply's own page when its thread goes deeper than shown here.
export default function Comment ({ comment, depth = 1 }) {
  const t = useTranslations('Item')
  const tHome = useTranslations('Home')
  const format = useFormatter()
  const router = useRouter()
  const now = useNow({ updateInterval: 60 * 1000 })
  const { data } = useQuery(ME)
  const [collapsed, setCollapsed] = useState(false)
  const [mode, setMode] = useState(null) // 'reply' | 'edit'
  const [deleteItem] = useMutation(DELETE_ITEM)
  const me = data?.me

  const canEdit = comment.editableUntil && new Date(comment.editableUntil) > now
  const hiddenReplies = comment.ncomments > 0 && comment.replies.length === 0

  const onReply = () => {
    if (!me) {
      router.push({ pathname: '/login', query: { callback: router.asPath } })
      return
    }
    setMode(mode === 'reply' ? null : 'reply')
  }

  const onDelete = () => {
    if (window.confirm(t('deleteConfirm'))) deleteItem({ variables: { id: comment.id } }).catch(() => {})
  }

  return (
    <div className={styles.comment} id={`c${comment.id}`}>
      <div className={styles.meta}>
        <Upvote item={comment} />
        {comment.deleted
          ? <span className={styles.author}>{t('deletedAuthor')}</span>
          : (
            <>
              <span className={styles.author}>{comment.user.name}</span>
              {comment.user.role === 'FARMER' && <FarmerBadge />}
            </>
            )}
        {' · '}
        {tHome('points', { count: comment.upvotes })}
        {' · '}
        <Link href={`/items/${comment.id}`} className={styles.link} suppressHydrationWarning>
          {format.relativeTime(new Date(comment.createdAt), now)}
        </Link>
        <button type='button' className={styles.toggle} onClick={() => setCollapsed(!collapsed)} aria-expanded={!collapsed}>
          {collapsed ? t('expand', { count: comment.ncomments + 1 }) : t('collapse')}
        </button>
      </div>
      {!collapsed && (
        <>
          {mode === 'edit'
            ? <ReplyForm id={comment.id} initialText={comment.text} autoFocus onDone={() => setMode(null)} onCancel={() => setMode(null)} />
            : comment.deleted
              ? <p className={styles.deleted}>{t('deleted')}</p>
              : <Text className={styles.text}>{comment.text}</Text>}
          {!comment.deleted && mode !== 'edit' && (
            <div className={styles.actions}>
              <button type='button' onClick={onReply}>{t('reply')}</button>
              {canEdit && <button type='button' onClick={() => setMode('edit')}>{t('edit')}</button>}
              {comment.mine && <button type='button' onClick={onDelete}>{t('delete')}</button>}
            </div>
          )}
          {mode === 'reply' && (
            <ReplyForm parentId={comment.id} autoFocus onDone={() => setMode(null)} onCancel={() => setMode(null)} />
          )}
          {comment.replies.length > 0 && (
            <div className={styles.replies}>
              {comment.replies.map(reply => <Comment key={reply.id} comment={reply} depth={depth + 1} />)}
            </div>
          )}
          {hiddenReplies && (
            <Link href={`/items/${comment.id}`} className={styles.more}>
              {t('moreReplies', { count: comment.ncomments })}
            </Link>
          )}
        </>
      )}
    </div>
  )
}
