import FeedPage from '@/components/feed-page'
import { withMessages } from '@/lib/page'

export const getStaticProps = withMessages()

export default function New () {
  return <FeedPage sort='NEW' />
}
