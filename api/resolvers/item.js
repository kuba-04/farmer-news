import { COMMENT_DEPTH_LIMIT, ITEMS_LIMIT, ITEM_EDIT_SECONDS } from '@/lib/constants'
import { decodeCursor, nextCursorEncoded } from '@/lib/cursor'
import { isCategory } from '@/lib/categories'
import { validateComment, validatePost } from '@/lib/validate'
import { createItem } from '@/api/item/publish'
import { badInput, forbidden, notFound, unauthenticated } from '@/api/errors'

// Item list, item page and comment tree, adapted from stacker.news (MIT; see
// THIRD_PARTY_NOTICES.md) api/resolvers/item.js and comment-tree.js, without
// territories, boosts, zaps or sats filters. Data access goes through
// context.stores (api/stores).

function toId (id) {
  const n = Number(id)
  return Number.isSafeInteger(n) && n > 0 ? n : null
}

function canEdit (item, me, now = new Date()) {
  if (!me || item.deletedAt) return false
  if (me.role === 'ADMIN') return true
  return item.userId === me.id && now - new Date(item.createdAt) < ITEM_EDIT_SECONDS * 1000
}

async function loadItem (stores, me, id) {
  if (!me) throw unauthenticated()
  const itemId = toId(id)
  const item = itemId && await stores.items.get(itemId)
  if (!item) throw notFound()
  return item
}

export default {
  Query: {
    items: async (parent, { sort, category, cursor }, { stores }) => {
      if (category && !isCategory(category)) return { cursor: null, items: [] }
      const decoded = decodeCursor(cursor)
      const items = await stores.items.list({
        sort, category, time: decoded.time, offset: decoded.offset, limit: ITEMS_LIMIT + 1
      })
      const hasMore = items.length > ITEMS_LIMIT
      return { cursor: hasMore ? nextCursorEncoded(decoded, ITEMS_LIMIT) : null, items: items.slice(0, ITEMS_LIMIT) }
    },
    item: async (parent, { id }, { stores }) => {
      const itemId = toId(id)
      return itemId ? stores.items.get(itemId) : null
    }
  },

  Mutation: {
    upsertPost: async (parent, { id, input }, { stores, me }) => {
      if (!me) throw unauthenticated()
      const { values, errors } = validatePost(input)
      if (Object.keys(errors).length) throw badInput(errors)

      if (id) {
        const item = await loadItem(stores, me, id)
        if (item.parentId) throw badInput({ id: 'notAPost' })
        if (!canEdit(item, me)) throw forbidden('editWindowPassed')
        return stores.items.update(item.id, values)
      }
      return createItem(stores, me, values)
    },

    upsertComment: async (parent, { id, parentId, text }, { stores, me }) => {
      if (!me) throw unauthenticated()
      const { values, errors } = validateComment({ text })
      if (Object.keys(errors).length) throw badInput(errors)

      if (id) {
        const item = await loadItem(stores, me, id)
        if (!item.parentId) throw badInput({ id: 'notAComment' })
        if (!canEdit(item, me)) throw forbidden('editWindowPassed')
        return stores.items.update(item.id, values)
      }

      const pid = toId(parentId)
      if (!pid) throw badInput({ parentId: 'parentRequired' })
      const item = await createItem(stores, me, { ...values, parentId: pid })
      if (!item) throw notFound()
      return item
    },

    toggleUpvote: async (parent, { id }, { stores, me }) => {
      const item = await loadItem(stores, me, id)
      if (item.deletedAt) throw notFound()
      if (item.userId === me.id) throw forbidden('ownItem')
      const { voted, upvotes } = await stores.votes.toggle(me.id, item.id)
      return { ...item, upvotes, meVote: voted }
    },

    deleteItem: async (parent, { id }, { stores, me }) => {
      const item = await loadItem(stores, me, id)
      if (item.userId !== me.id && me.role !== 'ADMIN') throw forbidden('notYours')
      if (item.deletedAt) return item
      return stores.items.softDelete(item.id)
    }
  },

  Item: {
    user: (item, args, { stores }) => item.user ?? stores.users.get(item.userId),
    // a deleted item keeps its place in the thread but shows no content
    title: item => item.deletedAt ? null : item.title,
    text: item => item.deletedAt ? null : item.text,
    url: item => item.deletedAt ? null : item.url,
    deleted: item => Boolean(item.deletedAt),
    mine: (item, args, { me }) => Boolean(me && item.userId === me.id),
    meVote: async (item, args, { me, stores }) => {
      if (!me) return false
      if (item.meVote !== undefined) return item.meVote
      const voted = await stores.votes.votedItemIds(me.id, [item.id])
      return voted.length > 0
    },
    editableUntil: (item, args, { me }) => {
      if (!canEdit(item, me)) return null
      if (me.role === 'ADMIN') return null
      return new Date(new Date(item.createdAt).getTime() + ITEM_EDIT_SECONDS * 1000)
    },
    root: (item, args, { stores }) => item.rootId ? stores.items.get(item.rootId) : null,
    comments: async (item, { sort }, { stores, me }) => {
      if (item.ncomments === 0) return []
      const comments = await stores.items.comments(item.id, { sort, depth: COMMENT_DEPTH_LIMIT, at: new Date() })
      if (me && comments.length) {
        const voted = new Set(await stores.votes.votedItemIds(me.id, comments.map(c => c.id)))
        return comments.map(c => ({ ...c, meVote: voted.has(c.id) }))
      }
      return comments
    }
  }
}
