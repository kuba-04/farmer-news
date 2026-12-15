import Link from 'next/link'
import { useQuery } from '@apollo/client/react'
import { useTranslations } from 'next-intl'
import Button from 'react-bootstrap/Button'
import { ITEMS } from '@/fragments/items'
import ItemMeta from '@/components/item-meta'
import Upvote from '@/components/upvote'
import { hostname } from '@/lib/url'
import styles from './item-list.module.scss'

export default function ItemList ({ sort = 'HOT', category }) {
  const t = useTranslations('Home')
  const variables = { sort, category }
  const { data, loading, error, fetchMore } = useQuery(ITEMS, { variables, notifyOnNetworkStatusChange: true })

  if (error && !data) return <p className='text-danger'>{t('error')}</p>
  if (loading && !data) return <p className={styles.muted}>{t('loading')}</p>

  const items = data?.items?.items ?? []
  const cursor = data?.items?.cursor
  if (items.length === 0) {
    return <p className={styles.empty}>{t('empty')}</p>
  }

  return (
    <>
      <ol className={styles.list}>
        {items.map(item => (
          <li key={item.id} className={styles.item}>
            <div className={styles.row}>
              <Upvote item={item} />
              <div>
                <Link href={`/items/${item.id}`} className={styles.title}>{item.title}</Link>
                {item.url && hostname(item.url) && (
                  <a href={item.url} className={styles.host} target='_blank' rel='noopener noreferrer nofollow'>
                    ({hostname(item.url)})
                  </a>
                )}
                <ItemMeta item={item} />
              </div>
            </div>
          </li>
        ))}
      </ol>
      {cursor && (
        <Button
          variant='outline-secondary'
          size='sm'
          className={styles.more}
          disabled={loading}
          onClick={() => fetchMore({ variables: { ...variables, cursor } })}
        >
          {loading ? t('loading') : t('more')}
        </Button>
      )}
    </>
  )
}
