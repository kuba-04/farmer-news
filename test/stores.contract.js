// The contract every store adapter must pass (see api/stores/index.js).
// test/stores.memory.test.js runs it on the in-memory adapter; test/stores.postgres.test.js
// runs it on Postgres when DATABASE_URL is set (always in CI).
//
// Each run uses its own random category and user names, so it can run against a
// database that already holds other data.
import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { StoreConflictError } from '@/api/stores/errors'

const hex = n => randomBytes(n).toString('hex')

export function storeContract (name, { setup, teardown, skip = false }) {
  const tag = `c${hex(4)}`
  let stores, alice, bob
  const opts = { skip }

  before(async () => {
    if (skip) return
    stores = await setup()
    alice = await stores.users.create({ nostrPubkey: hex(32), name: `${tag}_alice`, role: 'FARMER' })
    bob = await stores.users.create({ nostrPubkey: hex(32), name: `${tag}_bob` })
  })

  after(async () => {
    if (!skip && teardown) await teardown({ userIds: [alice?.id, bob?.id].filter(Boolean) })
  })

  const post = async (user, title, extra = {}) => {
    const draft = await stores.items.createDraft(user.id, { title, category: tag, ...extra })
    await stores.items.publish(draft.id)
    return stores.items.get(draft.id)
  }
  const reply = async (user, parent, text) => {
    const draft = await stores.items.createDraft(user.id, { text, parentId: parent.id })
    await stores.items.publish(draft.id)
    return stores.items.get(draft.id)
  }

  test(`${name}: users are found by id, key and name, case-insensitively`, opts, async () => {
    assert.equal((await stores.users.get(alice.id)).name, `${tag}_alice`)
    assert.equal((await stores.users.getByPubkey(alice.nostrPubkey)).id, alice.id)
    assert.equal((await stores.users.getByName(`${tag}_ALICE`)).id, alice.id)
    assert.equal(alice.role, 'FARMER')
    assert.equal(bob.role, 'MEMBER')
    assert.equal(await stores.users.getByPubkey(hex(32)), null)
  })

  test(`${name}: a taken name or key is a conflict`, opts, async () => {
    await assert.rejects(stores.users.create({ nostrPubkey: hex(32), name: `${tag}_Alice` }),
      err => err instanceof StoreConflictError && err.field === 'name')
    await assert.rejects(stores.users.create({ nostrPubkey: alice.nostrPubkey, name: `${tag}_x` }),
      err => err instanceof StoreConflictError && err.field === 'nostrPubkey')
  })

  test(`${name}: a draft is hidden until published, and publishing twice does nothing`, opts, async () => {
    const draft = await stores.items.createDraft(alice.id, { title: 'szkic', category: tag })
    assert.equal(draft.status, 'DRAFT')
    assert.equal(draft.user.id, alice.id)
    assert.equal(await stores.items.get(draft.id), null)
    assert.equal((await stores.items.get(draft.id, { drafts: true })).id, draft.id)
    assert.equal(await stores.items.publish(draft.id), true)
    assert.equal(await stores.items.publish(draft.id), false)
    assert.equal((await stores.items.get(draft.id)).status, 'PUBLISHED')
  })

  test(`${name}: replies count up the thread and come back as a tree`, opts, async () => {
    const p = await post(alice, 'wątek')
    const r1 = await reply(bob, p, 'pierwsza')
    const r2 = await reply(alice, r1, 'druga')
    const r3 = await reply(bob, r2, 'trzecia')
    assert.equal(r3.rootId, p.id)
    assert.equal(r3.parentId, r2.id)

    const counts = await Promise.all([p, r1, r2, r3].map(i => stores.items.get(i.id)))
    assert.deepEqual(counts.map(i => i.ncomments), [3, 2, 1, 0])
    assert.ok(counts[0].lastCommentAt)

    const all = await stores.items.comments(p.id, { sort: 'NEW', depth: 8 })
    assert.deepEqual(all.map(c => c.id).sort(), [r1.id, r2.id, r3.id].sort())
    assert.ok(all.every(c => c.user?.id))
    const shallow = await stores.items.comments(p.id, { sort: 'NEW', depth: 2 })
    assert.deepEqual(shallow.map(c => c.id).sort(), [r1.id, r2.id].sort())
    const sub = await stores.items.comments(r1.id, { sort: 'NEW', depth: 8 })
    assert.deepEqual(sub.map(c => c.id).sort(), [r2.id, r3.id].sort())
  })

  test(`${name}: a reply to a missing or deleted item is refused`, opts, async () => {
    assert.equal(await stores.items.createDraft(bob.id, { text: 'x', parentId: 2147483000 }), null)
    const p = await post(alice, 'do usunięcia')
    await stores.items.softDelete(p.id)
    assert.equal(await stores.items.createDraft(bob.id, { text: 'x', parentId: p.id }), null)
  })

  test(`${name}: lists filter by category, skip replies, drafts and deleted posts, and page`, opts, async () => {
    const own = `${tag}l`
    const a = await post(alice, 'a', { category: own })
    const b = await post(bob, 'b', { category: own })
    const c = await post(alice, 'c', { category: own })
    await reply(bob, a, 'odpowiedź')
    await stores.items.createDraft(alice.id, { title: 'szkic', category: own })
    const gone = await post(alice, 'usunięty', { category: own })
    await stores.items.softDelete(gone.id)

    const time = new Date(Date.now() + 1000)
    const list = await stores.items.list({ sort: 'NEW', category: own, time, limit: 10 })
    assert.deepEqual(list.map(i => i.id), [c.id, b.id, a.id])
    assert.ok(list.every(i => i.user?.name))

    const page2 = await stores.items.list({ sort: 'NEW', category: own, time, offset: 1, limit: 1 })
    assert.deepEqual(page2.map(i => i.id), [b.id])

    // a listing pinned to an earlier time does not see newer posts
    const before = await stores.items.list({ sort: 'NEW', category: own, time: new Date(0), limit: 10 })
    assert.deepEqual(before, [])
  })

  test(`${name}: top and hot orders`, opts, async () => {
    const own = `${tag}r`
    const low = await post(alice, 'mało', { category: own })
    const high = await post(alice, 'dużo', { category: own })
    await stores.votes.toggle(bob.id, high.id)
    const time = new Date(Date.now() + 1000)
    const top = await stores.items.list({ sort: 'TOP', category: own, time, limit: 10 })
    assert.deepEqual(top.map(i => i.id), [high.id, low.id])
    const hot = await stores.items.list({ sort: 'HOT', category: own, time, limit: 10 })
    assert.deepEqual(hot.map(i => i.id), [high.id, low.id])
  })

  test(`${name}: an upvote toggles and is counted once`, opts, async () => {
    const p = await post(alice, 'głosy')
    assert.deepEqual(await stores.votes.toggle(bob.id, p.id), { voted: true, upvotes: 1 })
    assert.deepEqual(await stores.votes.votedItemIds(bob.id, [p.id, 2147483000]), [p.id])
    assert.deepEqual(await stores.votes.toggle(bob.id, p.id), { voted: false, upvotes: 0 })
    assert.deepEqual(await stores.votes.votedItemIds(bob.id, [p.id]), [])
    assert.deepEqual(await stores.votes.votedItemIds(bob.id, []), [])
  })

  test(`${name}: edit and soft delete`, opts, async () => {
    const p = await post(alice, 'stary tytuł')
    const edited = await stores.items.update(p.id, { title: 'nowy tytuł', text: 'treść' })
    assert.equal(edited.title, 'nowy tytuł')
    assert.equal(edited.text, 'treść')
    assert.equal(edited.user.id, alice.id)
    const deleted = await stores.items.softDelete(p.id)
    assert.ok(deleted.deletedAt)
    const again = await stores.items.softDelete(p.id)
    assert.equal(again.deletedAt.getTime(), deleted.deletedAt.getTime())
  })

  test(`${name}: a challenge can be used once and only before it expires`, opts, async () => {
    const now = new Date()
    const k1 = hex(32)
    await stores.auth.createChallenge({ k1, expiresAt: new Date(now.getTime() + 60000) })
    assert.equal(await stores.auth.consumeChallenge(k1, now), true)
    assert.equal(await stores.auth.consumeChallenge(k1, now), false)

    const old = hex(32)
    await stores.auth.createChallenge({ k1: old, expiresAt: new Date(now.getTime() - 1000) })
    assert.equal(await stores.auth.consumeChallenge(old, now), false)
    assert.equal(await stores.auth.consumeChallenge(hex(32), now), false)
  })

  test(`${name}: sessions are found until they expire or are deleted`, opts, async () => {
    const now = new Date()
    const live = hex(32)
    const dead = hex(32)
    await stores.auth.createSession({ tokenHash: live, userId: bob.id, expiresAt: new Date(now.getTime() + 60000) })
    await stores.auth.createSession({ tokenHash: dead, userId: bob.id, expiresAt: new Date(now.getTime() - 1000) })
    assert.equal((await stores.auth.getSession(live, now)).userId, bob.id)
    assert.equal(await stores.auth.getSession(dead, now), null)
    assert.ok(await stores.auth.deleteExpired(now) >= 1)
    await stores.auth.deleteSession(live)
    assert.equal(await stores.auth.getSession(live, now), null)
  })
}
