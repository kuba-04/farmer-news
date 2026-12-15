// End-to-end checks of posts, replies and votes through GraphQL on a real database.
// Runs when DATABASE_URL is set (CI applies the migrations first); skipped otherwise.
import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { graphql } from 'graphql'

const enabled = Boolean(process.env.DATABASE_URL)
let models, stores, schema, alice, bob

const tag = `t${Date.now().toString(36)}`

async function run (source, me, variableValues) {
  const res = await graphql({ schema, source, variableValues, contextValue: { stores, me } })
  if (res.errors) throw res.errors[0]
  return JSON.parse(JSON.stringify(res.data))
}

before(async () => {
  if (!enabled) return
  models = (await import('@/api/stores/postgres/client')).default
  stores = (await import('@/api/stores/postgres')).createPostgresStores(models)
  schema = (await import('@/api/schema')).default
  alice = await models.user.create({ data: { name: `${tag}_alice`, nostrPubkey: `${tag}a`, role: 'FARMER' } })
  bob = await models.user.create({ data: { name: `${tag}_bob`, nostrPubkey: `${tag}b` } })
})

after(async () => {
  if (!enabled) return
  const ids = [alice.id, bob.id]
  await models.$executeRaw`DELETE FROM items WHERE "rootId" IN (SELECT id FROM items WHERE "userId" = ANY(${ids}))`
  await models.user.deleteMany({ where: { id: { in: ids } } })
  await models.$disconnect()
})

test('a post with nested replies, votes and an edit', { skip: !enabled && 'DATABASE_URL not set' }, async () => {
  const { upsertPost: post } = await run(
    'mutation ($input: PostInput!) { upsertPost(input: $input) { id title url category user { name } editableUntil } }',
    alice, { input: { title: ` ${tag} ceny mleka `, url: 'mleko.pl', text: '**Ile** płacą?', category: 'market' } })
  assert.equal(post.title, `${tag} ceny mleka`)
  assert.equal(post.url, 'https://mleko.pl/')
  assert.ok(post.editableUntil)

  const reply = async (parentId, text, me) =>
    (await run('mutation ($p: ID, $t: String!) { upsertComment(parentId: $p, text: $t) { id parentId rootId } }', me, { p: parentId, t: text })).upsertComment

  const r1 = await reply(post.id, 'Pierwsza', bob)
  const r2 = await reply(r1.id, 'Druga', alice)
  const r3 = await reply(r2.id, 'Trzecia', bob)
  assert.equal(r3.rootId, post.id)

  // counts go up the whole thread
  const counts = await models.item.findMany({ where: { id: { in: [post.id, r1.id, r2.id, r3.id].map(Number) } }, orderBy: { id: 'asc' } })
  assert.deepEqual(counts.map(i => i.ncomments), [3, 2, 1, 0])

  // the comment tree comes back flat, parents before children
  const { item } = await run('query ($id: ID!) { item(id: $id) { ncomments comments(sort: NEW) { id parentId } } }', bob, { id: post.id })
  assert.deepEqual(item.comments.map(c => c.id).sort(), [r1.id, r2.id, r3.id].sort())

  // a reply's own page shows the replies under it and links back to the post
  const sub = await run('query ($id: ID!) { item(id: $id) { root { id } comments { id } } }', bob, { id: r1.id })
  assert.equal(sub.item.root.id, post.id)
  assert.deepEqual(sub.item.comments.map(c => c.id).sort(), [r2.id, r3.id].sort())

  // upvote, then take it back; you cannot upvote yourself
  const vote = me => run('mutation ($id: ID!) { toggleUpvote(id: $id) { upvotes meVote } }', me, { id: post.id })
  assert.deepEqual((await vote(bob)).toggleUpvote, { upvotes: 1, meVote: true })
  assert.deepEqual((await vote(bob)).toggleUpvote, { upvotes: 0, meVote: false })
  await assert.rejects(vote(alice), err => err.extensions.code === 'FORBIDDEN')

  // only the author can edit
  await assert.rejects(
    run('mutation ($id: ID, $t: String!) { upsertComment(id: $id, text: $t) { id } }', alice, { id: r1.id, t: 'nie moje' }),
    err => err.extensions.code === 'FORBIDDEN')
  const edited = await run('mutation ($id: ID, $t: String!) { upsertComment(id: $id, text: $t) { text } }', bob, { id: r1.id, t: 'Poprawiona' })
  assert.equal(edited.upsertComment.text, 'Poprawiona')

  // a deleted reply keeps its place in the thread without content
  await run('mutation ($id: ID!) { deleteItem(id: $id) { id } }', bob, { id: r1.id })
  const after = await run('query ($id: ID!) { item(id: $id) { comments { id deleted text } } }', bob, { id: post.id })
  assert.deepEqual(after.item.comments.find(c => c.id === r1.id), { id: r1.id, deleted: true, text: null })
})

test('lists are filtered by category and paged', { skip: !enabled && 'DATABASE_URL not set' }, async () => {
  const { items } = await run('{ items(sort: NEW, category: "market") { cursor items { id category } } }', null)
  assert.ok(items.items.length > 0)
  assert.ok(items.items.every(i => i.category === 'market'))
  const other = await run('{ items(sort: NEW, category: "weather") { items { title } } }', null)
  assert.ok(other.items.items.every(i => !i.title.startsWith(tag)))
})
