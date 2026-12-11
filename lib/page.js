import { loadMessages } from '@/lib/i18n'

// getStaticProps helper that gives a page its translated messages
export function withMessages (getProps) {
  return async (ctx) => {
    const messages = await loadMessages(ctx.locale)
    const result = getProps ? await getProps(ctx) : { props: {} }
    return { ...result, props: { ...result.props, messages } }
  }
}
