// The sign-in event, shared by the browser (which signs it) and the server
// (which checks it). Same shape as stacker.news's Nostr sign-in (MIT; see
// THIRD_PARTY_NOTICES.md): a NIP-98 style event that carries a one-time
// challenge (k1) from the server.
export const AUTH_EVENT_KIND = 27235
export const AUTH_EVENT_CONTENT = 'Farmer News sign-in'

// the address the event is bound to; the server checks the "u" tag against it
export function siteUrl () {
  return process.env.NEXT_PUBLIC_URL ?? (typeof window !== 'undefined' ? window.location.origin : '')
}

export function authEventTemplate (k1, url = siteUrl()) {
  return {
    kind: AUTH_EVENT_KIND,
    created_at: Math.floor(Date.now() / 1000),
    tags: [['challenge', k1], ['u', url], ['method', 'POST']],
    content: AUTH_EVENT_CONTENT
  }
}
