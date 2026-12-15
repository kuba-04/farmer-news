import Link from 'next/link'
import { useRouter } from 'next/router'
import { useTranslations } from 'next-intl'
import Layout from '@/components/layout'
import ItemList from '@/components/item-list'
import styles from './feed-page.module.scss'

const SORTS = ['HOT', 'NEW', 'TOP']

// Front page (/, /new, /top) or a category (/c/crops?sort=new).
export default function FeedPage ({ sort, category }) {
  const t = useTranslations('Header')
  const tCat = useTranslations('Categories')
  const tPost = useTranslations('Post')
  const router = useRouter()

  if (category) {
    const q = String(router.query.sort ?? '').toUpperCase()
    const catSort = SORTS.includes(q) ? q : 'HOT'
    return (
      <Layout title={tCat(category)}>
        <div className={styles.head}>
          <h1 className='h4 mb-0'>{tCat(category)}</h1>
          <nav className={styles.sorts}>
            {SORTS.map(s => (
              <Link
                key={s}
                href={s === 'HOT' ? `/c/${category}` : `/c/${category}?sort=${s.toLowerCase()}`}
                className={s === catSort ? styles.active : undefined}
              >
                {t(s.toLowerCase())}
              </Link>
            ))}
          </nav>
          <Link href={{ pathname: '/post', query: { category } }} className={styles.post}>{tPost('newInCategory')}</Link>
        </div>
        <ItemList sort={catSort} category={category} />
      </Layout>
    )
  }

  const heading = { HOT: 'hot', NEW: 'new', TOP: 'top' }[sort]
  return (
    <Layout>
      <h1 className='h4 mb-3'>{t(heading)}</h1>
      <ItemList sort={sort} />
    </Layout>
  )
}
