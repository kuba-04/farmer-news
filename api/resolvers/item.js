import { Prisma } from '@prisma/client'
import { COMMENT_DEPTH_LIMIT, ITEMS_LIMIT, ITEM_EDIT_SECONDS } from '@/lib/constants'
import { decodeCursor, nextCursorEncoded } from '@/lib/cursor'
import { isCategory } from '@/lib/categories'
import { validateComment, validatePost } from '@/lib/validate'
import { orderBySql } from '@/api/item/ranking'
import { createItem } from '@/api/item/publish'
import { badInput, forbidden, notFound, unauthenticated } from '@/api/errors'

// Item list, item page and comment tree, adapted from stacker.news (MIT; see
// THIRD_PARTY_NOTICES.md) api/resolvers/item.js and comment-tree.js, without
// territories, boosts, zaps or sats filters.

function toId (id) {
  const n = Number(id)
  return Number.isSafeInteger(n) && n > 0 ? n : null
}

// load items by id, keeping the order of ids
async function itemsByIds (models, ids) {
  if (ids.length === 0) return []
  const items = await models.item.findMany({ where: { id: { in: ids } }, include: { user: true } })
  const byId = new Map(items.map(i => [i.id, i]))
  return ids.map(id => byId.get(id)).filter(Boolean)
}

function canEdit (item, me, now = new Date()) {
  if (!me || item.deletedAt) return false
  if (me.role === 'ADMIN') return true
  return item.userId === me.id && now - new Date(item.createdAt) < ITEM_EDIT_SECONDS * 1000
}

async function loadOwnItem (models, me, id) {
  if (!me) throw unauthenticated()
  const itemId = toId(id)
  const item = itemId && await models.item.findFirst({ where: { id: itemId, status: 'PUBLISHED' } })
  if (!item) throw notFound()
  return item
}

export default {
  Query: {
    items: async (parent, { sort, category, cursor }, { models }) => {
      if (category && !isCategory(category)) return { cursor: null, items: [] }
      const decoded = decodeCursor(cursor)
      const rows = await models.$queryRaw`
        SELECT items.id FROM items
        WHERE items."parentId" IS NULL
          AND items.status = 'PUBLISHED'
          AND items."deletedAt" IS NULL
          AND items.created_at <= ${decoded.time}::timestamp
          ${category ? Prisma.sql`AND items.category = ${category}` : Prisma.empty}
        ORDER BY ${orderBySql(sort, decoded.time)}
        OFFSET ${decoded.offset}
        LIMIT ${ITEMS_LIMIT + 1}`
      const ids = rows.map(r => r.id)
      const hasMore = ids.length > ITEMS_LIMIT
      const items = await itemsByIds(models, ids.slice(0, ITEMS_LIMIT))
      return { cursor: hasMore ? nextCursorEncoded(decoded, ITEMS_LIMIT) : null, items }
    },
    item: async (parent, { id }, { models }) => {
      const itemId = toId(id)
      if (!itemId) return null
      return models.item.findFirst({
        where: { id: itemId, status: 'PUBLISHED' },
        include: { user: true }
      })
    }
  },

  Mutation: {
    upsertPost: async (parent, { id, input }, { models, me }) => {
      if (!me) throw unauthenticated()
      const { values, errors } = validatePost(input)
      if (Object.keys(errors).length) throw badInput(errors)

      if (id) {
        const item = await loadOwnItem(models, me, id)
        if (item.parentId) throw badInput({ id: 'notAPost' })
        if (!canEdit(item, me)) throw forbidden('editWindowPassed')
        return models.item.update({ where: { id: item.id }, data: values, include: { user: true } })
      }
      return createItem(models, me, values)
    },

    upsertComment: async (parent, { id, parentId, text }, { models, me }) => {
      if (!me) throw unauthenticated()
      const { values, errors } = validateComment({ text })
      if (Object.keys(errors).length) throw badInput(errors)

      if (id) {
        const item = await loadOwnItem(models, me, id)
        if (!item.parentId) throw badInput({ id: 'notAComment' })
        if (!canEdit(item, me)) throw forbidden('editWindowPassed')
        return models.item.update({ where: { id: item.id }, data: values, include: { user: true } })
      }

      const pid = toId(parentId)
      if (!pid) throw badInput({ parentId: 'parentRequired' })
      const item = await createItem(models, me, { ...values, parentId: pid })
      if (!item) throw notFound()
      return item
    },

    toggleUpvote: async (parent, { id }, { models, me }) => {
      if (!me) throw unauthenticated()
      const itemId = toId(id)
      return models.$transaction(async tx => {
        const item = itemId && await tx.item.findFirst({ where: { id: itemId, status: 'PUBLISHED', deletedAt: null } })
        if (!item) throw notFound()
        if (item.userId === me.id) throw forbidden('ownItem')
        const removed = await tx.vote.deleteMany({ where: { itemId, userId: me.id } })
        if (removed.count > 0) {
          await tx.$executeRaw`UPDATE items SET upvotes = GREATEST(upvotes - 1, 0) WHERE id = ${itemId}`
        } else {
          await tx.vote.create({ data: { itemId, userId: me.id } })
          await tx.$executeRaw`UPDATE items SET upvotes = upvotes + 1 WHERE id = ${itemId}`
        }
        return tx.item.findUnique({ where: { id: itemId }, include: { user: true } })
      })
    },

    deleteItem: async (parent, { id }, { models, me }) => {
      const item = await loadOwnItem(models, me, id)
      if (item.userId !== me.id && me.role !== 'ADMIN') throw forbidden('notYours')
      if (item.deletedAt) return item
      return models.item.update({ where: { id: item.id }, data: { deletedAt: new Date() }, include: { user: true } })
    }
  },

  Item: {
    user: (item, args, { models }) =>
      item.user ?? models.user.findUnique({ where: { id: item.userId } }),
    // a deleted item keeps its place in the thread but shows no content
    title: item => item.deletedAt ? null : item.title,
    text: item => item.deletedAt ? null : item.text,
    url: item => item.deletedAt ? null : item.url,
    deleted: item => Boolean(item.deletedAt),
    mine: (item, args, { me }) => Boolean(me && item.userId === me.id),
    meVote: async (item, args, { me, models }) => {
      if (!me) return false
      if (item.meVote !== undefined) return item.meVote
      const vote = await models.vote.findUnique({ where: { itemId_userId: { itemId: item.id, userId: me.id } } })
      return Boolean(vote)
    },
    editableUntil: (item, args, { me }) => {
      if (!canEdit(item, me)) return null
      if (me.role === 'ADMIN') return null
      return new Date(new Date(item.createdAt).getTime() + ITEM_EDIT_SECONDS * 1000)
    },
    root: (item, args, { models }) => {
      if (!item.rootId) return null
      return models.item.findUnique({ where: { id: item.rootId } })
    },
    // stacker.news fetchFullCommentRows: every published reply under this item
    // by ltree path, up to COMMENT_DEPTH_LIMIT levels down, in display order
    comments: async (item, { sort }, { models, me }) => {
      if (item.ncomments === 0) return []
      const rows = await models.$queryRaw`
        WITH root AS (SELECT path, nlevel(path) AS depth FROM items WHERE id = ${item.id})
        SELECT items.id FROM items JOIN root ON true
        WHERE items.id <> ${item.id}
          AND items.path <@ root.path
          AND nlevel(items.path) - root.depth <= ${COMMENT_DEPTH_LIMIT}
          AND items.status = 'PUBLISHED'
        ORDER BY (items."deletedAt" IS NULL) DESC, ${orderBySql(sort, new Date())}`
      const comments = await itemsByIds(models, rows.map(r => r.id))
      if (me && comments.length) {
        const votes = await models.vote.findMany({
          where: { userId: me.id, itemId: { in: comments.map(c => c.id) } },
          select: { itemId: true }
        })
        const voted = new Set(votes.map(v => v.itemId))
        for (const c of comments) c.meVote = voted.has(c.id)
      }
      return comments
    }
  }
}
