import { Prisma } from '@prisma/client'
import { orderBySql } from './ranking'

// ItemStore on Postgres. Queries adapted from stacker.news (MIT; see
// THIRD_PARTY_NOTICES.md) api/resolvers/item.js and comment-tree.js.
export function createItemStore (prisma) {
  // load items with their authors, keeping the order of ids
  async function byIds (ids) {
    if (ids.length === 0) return []
    const items = await prisma.item.findMany({ where: { id: { in: ids } }, include: { user: true } })
    const byId = new Map(items.map(i => [i.id, i]))
    return ids.map(id => byId.get(id)).filter(Boolean)
  }

  return {
    // published, not deleted posts created at or before `time`, in `sort` order
    async list ({ sort, category, time, offset = 0, limit }) {
      const rows = await prisma.$queryRaw`
        SELECT items.id FROM items
        WHERE items."parentId" IS NULL
          AND items.status = 'PUBLISHED'
          AND items."deletedAt" IS NULL
          AND items.created_at <= ${time}::timestamp
          ${category ? Prisma.sql`AND items.category = ${category}` : Prisma.empty}
        ORDER BY ${orderBySql(sort, time)}
        OFFSET ${offset}
        LIMIT ${limit}`
      return byIds(rows.map(r => r.id))
    },

    // a published item (or a draft too, with drafts: true) with its author
    async get (id, { drafts = false } = {}) {
      return prisma.item.findFirst({
        where: { id, ...(drafts ? {} : { status: 'PUBLISHED' }) },
        include: { user: true }
      })
    },

    // stacker.news fetchFullCommentRows: published replies under an item by
    // ltree path, up to `depth` levels down, deleted ones last
    async comments (id, { sort, depth, at = new Date() }) {
      const rows = await prisma.$queryRaw`
        WITH root AS (SELECT path, nlevel(path) AS depth FROM items WHERE id = ${id})
        SELECT items.id FROM items JOIN root ON true
        WHERE items.id <> ${id}
          AND items.path <@ root.path
          AND nlevel(items.path) - root.depth <= ${depth}
          AND items.status = 'PUBLISHED'
        ORDER BY (items."deletedAt" IS NULL) DESC, ${orderBySql(sort, at)}`
      return byIds(rows.map(r => r.id))
    },

    // Save a post or reply as a DRAFT. Returns null when the parent is missing,
    // unpublished or deleted.
    async createDraft (userId, data) {
      return prisma.$transaction(async tx => {
        let parent = null
        if (data.parentId) {
          parent = await tx.item.findFirst({
            where: { id: data.parentId, status: 'PUBLISHED', deletedAt: null },
            select: { id: true, rootId: true }
          })
          if (!parent) return null
        }
        const item = await tx.item.create({
          data: {
            title: data.title ?? null,
            text: data.text ?? null,
            url: data.url ?? null,
            category: data.category ?? null,
            parentId: parent?.id ?? null,
            rootId: parent ? (parent.rootId ?? parent.id) : null,
            userId,
            status: 'DRAFT'
          }
        })
        // materialized path, e.g. "1.4.7", as used by stacker.news's comment tree
        if (parent) {
          await tx.$executeRaw`UPDATE items SET path = (SELECT path FROM items WHERE id = ${parent.id}) || ${String(item.id)}::ltree WHERE id = ${item.id}`
        } else {
          await tx.$executeRaw`UPDATE items SET path = ${String(item.id)}::ltree WHERE id = ${item.id}`
        }
        return tx.item.findUnique({ where: { id: item.id }, include: { user: true } })
      })
    },

    // Publish a draft and count it as a reply on every item above it. Returns
    // false when the item was not a draft, so calling it twice is safe.
    async publish (id) {
      return prisma.$transaction(async tx => {
        const published = await tx.$executeRaw`
          UPDATE items SET status = 'PUBLISHED', created_at = now() AT TIME ZONE 'UTC'
          WHERE id = ${id} AND status = 'DRAFT'`
        if (published === 0) return false
        await tx.$executeRaw`
          UPDATE items AS a
          SET ncomments = a.ncomments + 1, "lastCommentAt" = now() AT TIME ZONE 'UTC'
          FROM items AS c
          WHERE c.id = ${id} AND c."parentId" IS NOT NULL
            AND a.path @> c.path AND a.id <> c.id`
        return true
      })
    },

    // change title, text, url or category
    async update (id, values) {
      const data = {}
      for (const key of ['title', 'text', 'url', 'category']) {
        if (key in values) data[key] = values[key]
      }
      return prisma.item.update({ where: { id }, data, include: { user: true } })
    },

    // mark as deleted; the item keeps its place in the thread
    async softDelete (id) {
      await prisma.item.updateMany({ where: { id, deletedAt: null }, data: { deletedAt: new Date() } })
      return prisma.item.findUnique({ where: { id }, include: { user: true } })
    }
  }
}
