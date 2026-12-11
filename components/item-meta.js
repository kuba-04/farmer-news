import Link from 'next/link'
import { useTranslations, useFormatter, useNow } from 'next-intl'
import styles from './item-meta.module.scss'

export default function ItemMeta ({ item, showComments = true }) {
  const t = useTranslations('Home')
  const tCat = useTranslations('Categories')
  const format = useFormatter()
  // pass the current time explicitly; it refreshes every minute
  const now = useNow({ updateInterval: 60 * 1000 })
  return (
    <div className={styles.meta}>
      {t('points', { count: item.upvotes })}
      {' · '}
      <span className={styles.author}>{item.user.name}</span>
      {' · '}
      <span suppressHydrationWarning>{format.relativeTime(new Date(item.createdAt), now)}</span>
      {item.category && tCat.has(item.category) && (
        <>
          {' · '}
          <span className={styles.category}>{tCat(item.category)}</span>
        </>
      )}
      {showComments && (
        <>
          {' · '}
          <Link href={`/items/${item.id}`}>{t('comments', { count: item.ncomments })}</Link>
        </>
      )}
    </div>
  )
}
