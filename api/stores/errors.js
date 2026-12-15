// Thrown by a store when a unique value is already taken, e.g. a user name.
// `field` names the value so callers can turn it into an error code.
export class StoreConflictError extends Error {
  constructor (field) {
    super(`${field} is already taken`)
    this.name = 'StoreConflictError'
    this.field = field
  }
}
