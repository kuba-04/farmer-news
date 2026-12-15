import { compareItems } from '@/api/item/ranking'
import { StoreConflictError } from '../errors'

// In-memory adapter for every port (see api/stores/index.js), for fast unit
// tests. It behaves like the Postgres adapter; test/stores.contract.js checks
// that both give the same answers.
export function createMemoryStores () {
  const db = { users: [], items: [], votes: [], challenges: new Map(), sessions: new Map() }
  let nextUserId = 1
  let nextItemId = 1

  const userById = id => db.users.find(u => u.id === id) ?? null
  const withUser = item => item && { ...item, user: userById(item.userId) }
  const raw = id => db.items.find(i => i.id === id) ?? null
  const isAncestor = (a, c) => a.id !== c.id && c.path.length > a.path.length && a.path.every((id, n) => c.path[n] === id)

  const items = {
    async list ({ sort, category, time, offset = 0, limit }) {
      return db.items
        .filter(i => !i.parentId && i.status === 'PUBLISHED' && !i.deletedAt && i.createdAt <= time &&
          (!category || i.category === category))
        .sort(compareItems(sort, time))
        .slice(offset, offset + limit)
        .map(withUser)
    },

    async get (id, { drafts = false } = {}) {
      const item = raw(id)
      if (!item || (!drafts && item.status !== 'PUBLISHED')) return null
      return withUser(item)
    },

    async comments (id, { sort, depth, at = new Date() }) {
      const root = raw(id)
      if (!root) return []
      const order = compareItems(sort, at)
      return db.items
        .filter(i => isAncestor(root, i) && i.path.length - root.path.length <= depth && i.status === 'PUBLISHED')
        .sort((a, b) => (Boolean(a.deletedAt) - Boolean(b.deletedAt)) || order(a, b))
        .map(withUser)
    },

    async createDraft (userId, data) {
      let parent = null
      if (data.parentId) {
        parent = raw(data.parentId)
        if (!parent || parent.status !== 'PUBLISHED' || parent.deletedAt) return null
      }
      const now = new Date()
      const item = {
        id: nextItemId++,
        createdAt: now,
        updatedAt: now,
        title: data.title ?? null,
        text: data.text ?? null,
        url: data.url ?? null,
        category: data.category ?? null,
        userId,
        parentId: parent?.id ?? null,
        rootId: parent ? (parent.rootId ?? parent.id) : null,
        upvotes: 0,
        ncomments: 0,
        lastCommentAt: null,
        status: 'DRAFT',
        deletedAt: null
      }
      item.path = parent ? [...parent.path, item.id] : [item.id]
      db.items.push(item)
      return withUser(item)
    },

    async publish (id) {
      const item = raw(id)
      if (!item || item.status !== 'DRAFT') return false
      const now = new Date()
      item.status = 'PUBLISHED'
      item.createdAt = now
      if (item.parentId) {
        for (const a of db.items) {
          if (isAncestor(a, item)) {
            a.ncomments += 1
            a.lastCommentAt = now
          }
        }
      }
      return true
    },

    async update (id, values) {
      const item = raw(id)
      for (const key of ['title', 'text', 'url', 'category']) {
        if (key in values) item[key] = values[key]
      }
      item.updatedAt = new Date()
      return withUser(item)
    },

    async softDelete (id) {
      const item = raw(id)
      if (!item.deletedAt) item.deletedAt = new Date()
      return withUser(item)
    }
  }

  const votes = {
    async toggle (userId, itemId) {
      const item = raw(itemId)
      const n = db.votes.findIndex(v => v.userId === userId && v.itemId === itemId)
      if (n >= 0) {
        db.votes.splice(n, 1)
        item.upvotes = Math.max(item.upvotes - 1, 0)
      } else {
        db.votes.push({ userId, itemId, createdAt: new Date() })
        item.upvotes += 1
      }
      return { voted: n < 0, upvotes: item.upvotes }
    },

    async votedItemIds (userId, itemIds) {
      const wanted = new Set(itemIds)
      return db.votes.filter(v => v.userId === userId && wanted.has(v.itemId)).map(v => v.itemId)
    }
  }

  const users = {
    get: async id => userById(id),
    getByPubkey: async pubkey => db.users.find(u => u.nostrPubkey === pubkey) ?? null,
    // names are case-insensitive, like citext in Postgres
    getByName: async name => db.users.find(u => u.name?.toLowerCase() === name.toLowerCase()) ?? null,

    async create ({ nostrPubkey, name, role = 'MEMBER' }) {
      if (db.users.some(u => u.nostrPubkey === nostrPubkey)) throw new StoreConflictError('nostrPubkey')
      if (name && await users.getByName(name)) throw new StoreConflictError('name')
      const now = new Date()
      const user = { id: nextUserId++, createdAt: now, updatedAt: now, nostrPubkey, name: name ?? null, role }
      db.users.push(user)
      return user
    }
  }

  const auth = {
    async createChallenge ({ k1, expiresAt }) {
      db.challenges.set(k1, { k1, expiresAt, createdAt: new Date() })
    },

    async consumeChallenge (k1, now = new Date()) {
      const challenge = db.challenges.get(k1)
      db.challenges.delete(k1)
      return Boolean(challenge && challenge.expiresAt > now)
    },

    async createSession ({ tokenHash, userId, expiresAt }) {
      db.sessions.set(tokenHash, { tokenHash, userId, expiresAt, createdAt: new Date() })
    },

    async getSession (tokenHash, now = new Date()) {
      const session = db.sessions.get(tokenHash)
      if (!session || session.expiresAt <= now || !userById(session.userId)) return null
      return session
    },

    async deleteSession (tokenHash) {
      db.sessions.delete(tokenHash)
    },

    async deleteExpired (now = new Date()) {
      let n = 0
      for (const map of [db.challenges, db.sessions]) {
        for (const [key, row] of map) {
          if (row.expiresAt <= now) {
            map.delete(key)
            n++
          }
        }
      }
      return n
    }
  }

  return { items, votes, users, auth }
}
