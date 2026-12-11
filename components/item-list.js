import Link from 'next/link'
import { useQuery } from '@apollo/client/react'
import { useTranslations } from 'next-intl'
import { ITEMS } from '@/fragments/items'
import ItemMeta from '@/components/item-meta'
import { hostname } from '@/lib/url'
import styles from './item-list.module.scss'

export default function ItemList ({ sort = 'HOT' }) {
  const t = useTranslations('Home')
  const { data, loading, error } = useQuery(ITEMS, { variables: { sort } })

  if (error) return <p className='text-danger'>{t('error')}</p>
  if (loading && !data) return <p className={styles.muted}>{t('loading')}</p>

  const items = data?.items?.items ?? []
  if (items.length === 0) {
    return <p className={styles.empty}>{t('empty')}</p>
  }

  return (
    <ol className={styles.list}>
      {items.map(item => (
        <li key={item.id} className={styles.item}>
          <Link href={`/items/${item.id}`} className={styles.title}>{item.title}</Link>
          {item.url && hostname(item.url) && (
            <a href={item.url} className={styles.host} target='_blank' rel='noopener noreferrer nofollow'>
              ({hostname(item.url)})
            </a>
          )}
          <ItemMeta item={item} />
        </li>
      ))}
    </ol>
  )
}
