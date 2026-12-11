import { useTranslations } from 'next-intl'
import Layout from '@/components/layout'
import ItemList from '@/components/item-list'

export default function FeedPage ({ sort }) {
  const t = useTranslations('Header')
  const heading = { HOT: 'hot', NEW: 'new', TOP: 'top' }[sort]
  return (
    <Layout>
      <h1 className='h4 mb-3'>{t(heading)}</h1>
      <ItemList sort={sort} />
    </Layout>
  )
}
