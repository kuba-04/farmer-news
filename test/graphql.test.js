import { test } from 'node:test'
import assert from 'node:assert/strict'
import { graphql } from 'graphql'
import schema from '@/api/schema'

// a stand-in for Prisma so the schema can be tested without a database
function fakeModels (items = []) {
  return {
    $queryRaw: async () => items.map(i => ({ id: i.id })),
    item: { findMany: async () => items }
  }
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

test('writing needs a signed-in user', async () => {
  const mutations = [
    'mutation { upsertPost(input: { title: "Ceny", category: "market" }) { id } }',
    'mutation { upsertComment(parentId: 1, text: "Tak") { id } }',
    'mutation { toggleUpvote(id: 1) { id } }',
    'mutation { deleteItem(id: 1) { id } }'
  ]
  for (const source of mutations) {
    const res = await graphql({ schema, source, contextValue: { models: fakeModels(), me: null } })
    assert.equal(res.errors?.[0]?.extensions?.code, 'UNAUTHENTICATED', source)
  }
})

test('an invalid post is rejected with a code per field', async () => {
  const res = await graphql({
    schema,
    source: 'mutation { upsertPost(input: { title: "a", url: "ftp://x.pl", category: "cars" }) { id } }',
    contextValue: { models: fakeModels(), me: { id: 1, role: 'MEMBER' } }
  })
  assert.equal(res.errors[0].extensions.code, 'BAD_USER_INPUT')
  assert.deepEqual(res.errors[0].extensions.fields, { title: 'titleTooShort', url: 'urlInvalid', category: 'categoryRequired' })
})

test('an unknown category lists nothing', async () => {
  const createdAt = new Date()
  const models = fakeModels([{ id: 1, createdAt, title: 'x', upvotes: 0, ncomments: 0, user: { id: 1, name: 'a', role: 'MEMBER', createdAt } }])
  const res = await graphql({ schema, source: '{ items(category: "cars") { items { id } } }', contextValue: { models } })
  assert.deepEqual(res.data.items.items, [])
})
