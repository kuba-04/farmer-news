// Content-Security-Policy. The account key lives in this browser, so a script
// injected into the page could sign as the user: only our own scripts may run,
// and there are no third-party scripts at all. Development adds what Next's
// hot reload needs (eval and its websocket).
const dev = process.env.NODE_ENV !== 'production'

function csp ({ connect = [] } = {}) {
  return [
    "default-src 'self'",
    `script-src 'self'${dev ? " 'unsafe-eval' 'unsafe-inline'" : ''}`,
    // react-bootstrap and next set inline style attributes
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self'",
    ['connect-src', "'self'", ...connect, ...(dev ? ['ws:'] : [])].join(' '),
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'"
  ].join('; ')
}

/** @type {import('next').NextConfig} */
module.exports = {
  reactStrictMode: true,
  poweredByHeader: false,
  sassOptions: {
    // bootstrap 5 still uses @import and legacy color functions
    quietDeps: true,
    silenceDeprecations: ['import', 'global-builtin', 'color-functions', 'if-function']
  },
  // keep in sync with lib/i18n.js
  i18n: {
    locales: ['pl', 'en'],
    defaultLocale: 'pl',
    localeDetection: false
  },
  async headers () {
    return [{
      source: '/:path*',
      headers: [
        { key: 'Content-Security-Policy', value: csp() },
        { key: 'X-Content-Type-Options', value: 'nosniff' },
        { key: 'X-Frame-Options', value: 'DENY' },
        { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
        { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' }
      ]
    }, {
      // "more options" sign-in talks to a remote signer over Nostr relays
      // (wss:) and may look up a NIP-05 address (https:); only on /login.
      // Listed last so it replaces the policy above on these paths.
      source: '/login',
      headers: [{ key: 'Content-Security-Policy', value: csp({ connect: ['wss:', 'https:'] }) }]
    }]
  }
}
