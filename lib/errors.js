// Turn a GraphQL error into translation keys from messages "Errors".
// Returns { form, fields } where fields maps a form field to a key.
export function errorKeys (error) {
  const gqlError = error?.errors?.[0] ?? error?.graphQLErrors?.[0]
  const ext = gqlError?.extensions ?? {}
  switch (ext.code) {
    case 'BAD_USER_INPUT':
      return { form: null, fields: ext.fields ?? {} }
    case 'UNAUTHENTICATED':
      return { form: 'signInFirst', fields: {} }
    case 'FORBIDDEN':
      return { form: ext.reason ?? 'forbidden', fields: {} }
    case 'NOT_FOUND':
      return { form: 'notFound', fields: {} }
    default:
      return { form: 'generic', fields: {} }
  }
}
