// Draft-then-publish. Every post and reply is written as a DRAFT and published
// once it is allowed to go live. For now posting is free for everyone, so
// createItem publishes at once. Paid posting (BLIK through ING Pay, milestone 5)
// plugs in here: when itemCost() is above zero, createItem leaves the draft and
// a PayIn is created; the payment webhook then calls stores.items.publish.

// cost in grosze; 0 means free
export function itemCost (/* me, { parentId } */) {
  return 0
}

// returns the item, or null when the parent is missing or deleted
export async function createItem (stores, me, data) {
  const draft = await stores.items.createDraft(me.id, data)
  if (!draft) return null
  if (itemCost(me, data) === 0) {
    await stores.items.publish(draft.id)
  }
  return stores.items.get(draft.id, { drafts: true })
}
