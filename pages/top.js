import FeedPage from '@/components/feed-page'
import { withMessages } from '@/lib/page'

export const getStaticProps = withMessages()

export default function Top () {
  return <FeedPage sort='TOP' />
}
