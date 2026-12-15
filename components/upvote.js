import { useRouter } from 'next/router'
import { useMutation, useQuery } from '@apollo/client/react'
import { useTranslations } from 'next-intl'
import { TOGGLE_UPVOTE } from '@/fragments/items'
import { ME } from '@/fragments/users'
import styles from './upvote.module.scss'

// Free upvote arrow. Pressing it again takes the upvote back.
export default function Upvote ({ item }) {
  const t = useTranslations('Vote')
  const router = useRouter()
  const { data } = useQuery(ME)
  const [toggle, { loading }] = useMutation(TOGGLE_UPVOTE)
  const me = data?.me

  if (item.deleted) return <span className={styles.spacer} />
  if (me && item.mine) {
    return <span className={styles.spacer} title={t('own')} />
  }

  const onClick = () => {
    if (!me) {
      router.push({ pathname: '/login', query: { callback: router.asPath } })
      return
    }
    toggle({
      variables: { id: item.id },
      optimisticResponse: {
        toggleUpvote: {
          __typename: 'Item',
          id: item.id,
          upvotes: item.upvotes + (item.meVote ? -1 : 1),
          meVote: !item.meVote
        }
      }
    }).catch(() => {})
  }

  return (
    <button
      type='button'
      className={`${styles.upvote} ${item.meVote ? styles.voted : ''}`}
      onClick={onClick}
      disabled={loading}
      aria-pressed={item.meVote}
      aria-label={item.meVote ? t('remove') : t('upvote')}
      title={item.meVote ? t('remove') : t('upvote')}
    >
      ▲
    </button>
  )
}
