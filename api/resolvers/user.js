export default {
  Query: {
    // sign-in arrives in the "Accounts and sign-in" milestone; until then nobody is signed in
    me: (parent, args, { me }) => me ?? null
  }
}
