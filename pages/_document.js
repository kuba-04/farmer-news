import { Html, Head, Main, NextScript } from 'next/document'

export default function Document ({ locale }) {
  return (
    <Html lang={locale || 'pl'}>
      <Head>
        <link rel='icon' href='/favicon.svg' type='image/svg+xml' />
        <meta name='theme-color' content='#3f6b2a' />
      </Head>
      <body>
        <Main />
        <NextScript />
      </body>
    </Html>
  )
}

Document.getInitialProps = async (ctx) => {
  const initialProps = await ctx.defaultGetInitialProps(ctx)
  return { ...initialProps, locale: ctx.locale }
}
