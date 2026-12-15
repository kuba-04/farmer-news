import { Prisma } from '@prisma/client'

// Draft-then-publish. Every post and reply is written as a DRAFT and published
// once it is allowed to go live. For now posting is free for everyone, so
// createItem publishes at once. Paid posting (BLIK through ING Pay, milestone 5)
// plugs in here: when itemCost() is above zero, createItem leaves the draft and
// a PayIn is created; the payment webhook then calls publishItem.

// cost in grosze; 0 means free
export function itemCost (/* me, { parentId } */) {
  return 0
}

export async function createItem (models, me, data) {
  return models.$transaction(async tx => {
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
        ...data,
        rootId: parent ? (parent.rootId ?? parent.id) : null,
        userId: me.id,
        status: 'DRAFT'
      }
    })

    // materialized path, e.g. "1.4.7", as used by stacker.news's comment tree
    if (parent) {
      await tx.$executeRaw`UPDATE items SET path = (SELECT path FROM items WHERE id = ${parent.id}) || ${String(item.id)}::ltree WHERE id = ${item.id}`
    } else {
      await tx.$executeRaw`UPDATE items SET path = ${String(item.id)}::ltree WHERE id = ${item.id}`
    }

    if (itemCost(me, data) === 0) {
      await publishItem(tx, item.id)
    }
    return tx.item.findUnique({ where: { id: item.id }, include: { user: true } })
  })
}

// Publish a draft and count it as a reply on every item above it.
// Safe to call twice: a published item is left alone.
export async function publishItem (tx, id) {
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
}

export const published = Prisma.sql`items.status = 'PUBLISHED'`
