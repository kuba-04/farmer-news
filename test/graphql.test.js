import { test } from 'node:test'
import assert from 'node:assert/strict'
import { graphql } from 'graphql'
import schema from '@/api/schema'

// a stand-in for Prisma so the schema can be tested without a database
function fakeModels (items = []) {
  return { item: { findMany: async () => items } }
}

test('health query answers ok', async () => {
  const res = await graphql({ schema, source: '{ health }', contextValue: { models: fakeModels() } })
  assert.equal(res.errors, undefined)
  assert.equal(res.data.health, 'ok')
})

test('me is null while nobody is signed in', async () => {
  const res = await graphql({ schema, source: '{ me { id } }', contextValue: { models: fakeModels(), me: null } })
  assert.equal(res.errors, undefined)
  assert.equal(res.data.me, null)
})

test('items returns an empty list on an empty database', async () => {
  const res = await graphql({ schema, source: '{ items { cursor items { id } } }', contextValue: { models: fakeModels() } })
  assert.equal(res.errors, undefined)
  assert.deepEqual(JSON.parse(JSON.stringify(res.data.items)), { cursor: null, items: [] })
})

test('items serializes dates and nested users', async () => {
  const createdAt = new Date('2026-12-11T12:00:00Z')
  const models = fakeModels([{ id: 1, createdAt, title: 'Ceny pszenicy', upvotes: 2, ncomments: 0, user: { id: 7, name: 'jan', role: 'FARMER', createdAt } }])
  const res = await graphql({ schema, source: '{ items(sort: NEW) { items { id title createdAt user { name role } } } }', contextValue: { models } })
  assert.equal(res.errors, undefined)
  assert.deepEqual(JSON.parse(JSON.stringify(res.data.items.items[0])), { id: '1', title: 'Ceny pszenicy', createdAt: '2026-12-11T12:00:00.000Z', user: { name: 'jan', role: 'FARMER' } })
})
