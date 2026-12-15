import FeedPage from '@/components/feed-page'
import { CATEGORIES } from '@/lib/categories'
import { withMessages } from '@/lib/page'

export const getStaticPaths = async ({ locales = ['pl'] }) => ({
  paths: locales.flatMap(locale => CATEGORIES.map(category => ({ params: { category }, locale }))),
  fallback: false
})

export const getStaticProps = withMessages(({ params }) => ({ props: { category: params.category } }))

export default function Category ({ category }) {
  return <FeedPage category={category} />
}
