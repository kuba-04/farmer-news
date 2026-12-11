import '@/styles/globals.scss'
import { useRouter } from 'next/router'
import { NextIntlClientProvider } from 'next-intl'
import { ApolloProvider } from '@apollo/client/react'
import getApolloClient from '@/lib/apollo'
import { TIME_ZONE, normalizeLocale } from '@/lib/i18n'

// Pages load their own messages in getStaticProps/getServerSideProps
// (see loadMessages in lib/i18n.js) and pass them as pageProps.messages.
export default function App ({ Component, pageProps }) {
  const router = useRouter()
  const { messages, ...props } = pageProps
  return (
    <NextIntlClientProvider
      locale={normalizeLocale(router.locale)}
      messages={messages}
      timeZone={TIME_ZONE}
    >
      <ApolloProvider client={getApolloClient()}>
        <Component {...props} />
      </ApolloProvider>
    </NextIntlClientProvider>
  )
}
