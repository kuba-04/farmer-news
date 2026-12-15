export default {
  Query: {
    // the user signed in with this browser's session cookie (api/auth/session.js)
    me: (parent, args, { me }) => me ?? null
  }
}
