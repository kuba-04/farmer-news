import Link from 'next/link'
import { useTranslations, useFormatter, useNow } from 'next-intl'
import FarmerBadge from '@/components/farmer-badge'
import styles from './item-meta.module.scss'

export default function ItemMeta ({ item, showComments = true, children }) {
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
      {item.user.role === 'FARMER' && <FarmerBadge />}
      {' · '}
      <Link href={`/items/${item.id}`} className={styles.time} suppressHydrationWarning>
        {format.relativeTime(new Date(item.createdAt), now)}
      </Link>
      {item.category && tCat.has(item.category) && (
        <>
          {' · '}
          <Link href={`/c/${item.category}`} className={styles.category}>{tCat(item.category)}</Link>
        </>
      )}
      {showComments && (
        <>
          {' · '}
          <Link href={`/items/${item.id}`}>{t('comments', { count: item.ncomments })}</Link>
        </>
      )}
      {children}
    </div>
  )
}
