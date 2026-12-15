import { test } from 'node:test'
import assert from 'node:assert/strict'
import { graphql } from 'graphql'
import schema from '@/api/schema'

import { createMemoryStores } from '@/api/stores/memory'

// the in-memory stores stand in for the database
async function storesWith (posts = []) {
  const stores = createMemoryStores()
  for (const p of posts) {
    const user = await stores.users.getByName(p.user.name) ??
      await stores.users.create({ nostrPubkey: p.user.name.padEnd(64, '0'), name: p.user.name, role: p.user.role })
    const draft = await stores.items.createDraft(user.id, { title: p.title, category: p.category ?? 'market' })
    await stores.items.publish(draft.id)
  }
  return stores
}

test('health query answers ok', async () => {
  const res = await graphql({ schema, source: '{ health }', contextValue: { stores: await storesWith() } })
  assert.equal(res.errors, undefined)
  assert.equal(res.data.health, 'ok')
})

test('me is null while nobody is signed in', async () => {
  const res = await graphql({ schema, source: '{ me { id } }', contextValue: { stores: await storesWith(), me: null } })
  assert.equal(res.errors, undefined)
  assert.equal(res.data.me, null)
})

test('items returns an empty list on an empty database', async () => {
  const res = await graphql({ schema, source: '{ items { cursor items { id } } }', contextValue: { stores: await storesWith() } })
  assert.equal(res.errors, undefined)
  assert.deepEqual(JSON.parse(JSON.stringify(res.data.items)), { cursor: null, items: [] })
})

test('items serializes dates and nested users', async () => {
  const stores = await storesWith([{ title: 'Ceny pszenicy', user: { name: 'jan', role: 'FARMER' } }])
  const res = await graphql({ schema, source: '{ items(sort: NEW) { items { id title createdAt user { name role } } } }', contextValue: { stores } })
  assert.equal(res.errors, undefined)
  const item = JSON.parse(JSON.stringify(res.data.items.items[0]))
  assert.match(item.createdAt, /^\d{4}-\d\d-\d\dT.*Z$/)
  assert.deepEqual({ ...item, createdAt: undefined }, { id: '1', title: 'Ceny pszenicy', createdAt: undefined, user: { name: 'jan', role: 'FARMER' } })
})

test('writing needs a signed-in user', async () => {
  const mutations = [
    'mutation { upsertPost(input: { title: "Ceny", category: "market" }) { id } }',
    'mutation { upsertComment(parentId: 1, text: "Tak") { id } }',
    'mutation { toggleUpvote(id: 1) { id } }',
    'mutation { deleteItem(id: 1) { id } }'
  ]
  for (const source of mutations) {
    const res = await graphql({ schema, source, contextValue: { stores: await storesWith(), me: null } })
    assert.equal(res.errors?.[0]?.extensions?.code, 'UNAUTHENTICATED', source)
  }
})

test('an invalid post is rejected with a code per field', async () => {
  const res = await graphql({
    schema,
    source: 'mutation { upsertPost(input: { title: "a", url: "ftp://x.pl", category: "cars" }) { id } }',
    contextValue: { stores: await storesWith(), me: { id: 1, role: 'MEMBER' } }
  })
  assert.equal(res.errors[0].extensions.code, 'BAD_USER_INPUT')
  assert.deepEqual(res.errors[0].extensions.fields, { title: 'titleTooShort', url: 'urlInvalid', category: 'categoryRequired' })
})

test('an unknown category lists nothing', async () => {
  const stores = await storesWith([{ title: 'xyz', user: { name: 'a', role: 'MEMBER' } }])
  const res = await graphql({ schema, source: '{ items(category: "cars") { items { id } } }', contextValue: { stores } })
  assert.deepEqual(res.data.items.items, [])
})

test('posts, replies, votes and edits work on the in-memory stores', async () => {
  const stores = createMemoryStores()
  const alice = await stores.users.create({ nostrPubkey: 'a'.repeat(64), name: 'alice', role: 'FARMER' })
  const bob = await stores.users.create({ nostrPubkey: 'b'.repeat(64), name: 'bob' })
  const run = async (source, me, variableValues) => {
    const res = await graphql({ schema, source, variableValues, contextValue: { stores, me } })
    if (res.errors) throw res.errors[0]
    return JSON.parse(JSON.stringify(res.data))
  }

  const { upsertPost: post } = await run('mutation { upsertPost(input: { title: "Ceny mleka", category: "market" }) { id editableUntil } }', alice)
  assert.ok(post.editableUntil)
  const { upsertComment: r1 } = await run('mutation ($p: ID) { upsertComment(parentId: $p, text: "Tak") { id rootId } }', bob, { p: post.id })
  assert.equal(r1.rootId, post.id)
  await run('mutation ($p: ID) { upsertComment(parentId: $p, text: "Nie") { id } }', alice, { p: r1.id })

  const vote = me => run('mutation ($id: ID!) { toggleUpvote(id: $id) { upvotes meVote } }', me, { id: post.id })
  assert.deepEqual((await vote(bob)).toggleUpvote, { upvotes: 1, meVote: true })
  await assert.rejects(vote(alice), err => err.extensions.code === 'FORBIDDEN')

  const { item } = await run('query ($id: ID!) { item(id: $id) { ncomments upvotes meVote comments { text meVote user { name } } } }', bob, { id: post.id })
  assert.equal(item.ncomments, 2)
  assert.equal(item.meVote, true)
  assert.deepEqual(item.comments.map(c => c.text).sort(), ['Nie', 'Tak'])

  await assert.rejects(run('mutation ($id: ID!) { deleteItem(id: $id) { id } }', bob, { id: post.id }), err => err.extensions.code === 'FORBIDDEN')
  const { deleteItem } = await run('mutation ($id: ID!) { deleteItem(id: $id) { deleted title } }', alice, { id: post.id })
  assert.deepEqual(deleteItem, { deleted: true, title: null })
})
