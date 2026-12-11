import { useTranslations, useFormatter, useNow } from 'next-intl'
import styles from './comment.module.scss'

export default function Comment ({ comment }) {
  const t = useTranslations('Item')
  const format = useFormatter()
  // pass the current time explicitly; it refreshes every minute
  const now = useNow({ updateInterval: 60 * 1000 })
  return (
    <div className={styles.comment}>
      <div className={styles.meta}>
        <span className={styles.author}>{comment.user.name}</span>
        {comment.user.role === 'FARMER' && <span className={styles.badge}>{t('farmer')}</span>}
        {' · '}
        <span suppressHydrationWarning>{format.relativeTime(new Date(comment.createdAt), now)}</span>
      </div>
      <div className={styles.text}>{comment.text}</div>
      {comment.replies.length > 0 && (
        <div className={styles.replies}>
          {comment.replies.map(reply => <Comment key={reply.id} comment={reply} />)}
        </div>
      )}
    </div>
  )
}
