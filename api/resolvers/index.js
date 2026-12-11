import { GraphQLScalarType, Kind } from 'graphql'
import item from './item'
import user from './user'

const date = new GraphQLScalarType({
  name: 'Date',
  description: 'ISO 8601 date-time string',
  serialize (value) {
    return value instanceof Date ? value.toISOString() : new Date(value).toISOString()
  },
  parseValue (value) {
    return new Date(value)
  },
  parseLiteral (ast) {
    return ast.kind === Kind.STRING ? new Date(ast.value) : null
  }
})

const health = {
  Query: {
    health: () => 'ok'
  }
}

export default [{ Date: date }, health, user, item]
