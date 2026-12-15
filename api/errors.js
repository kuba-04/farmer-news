import { GraphQLError } from 'graphql'

// Error codes the client translates (messages "Errors").
export function unauthenticated () {
  return new GraphQLError('you must be signed in', { extensions: { code: 'UNAUTHENTICATED' } })
}

export function forbidden (reason = 'forbidden') {
  return new GraphQLError(reason, { extensions: { code: 'FORBIDDEN', reason } })
}

export function notFound () {
  return new GraphQLError('not found', { extensions: { code: 'NOT_FOUND' } })
}

// fields maps a form field to an error code, e.g. { title: 'titleTooShort' }
export function badInput (fields) {
  return new GraphQLError('invalid input', { extensions: { code: 'BAD_USER_INPUT', fields } })
}
