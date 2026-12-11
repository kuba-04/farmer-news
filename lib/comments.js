// Nest a flat list of replies under their parents.
export function buildCommentTree (rootId, comments) {
  const byParent = new Map()
  for (const c of comments) {
    const key = String(c.parentId)
    if (!byParent.has(key)) byParent.set(key, [])
    byParent.get(key).push(c)
  }
  const attach = id => (byParent.get(String(id)) ?? []).map(c => ({ ...c, replies: attach(c.id) }))
  return attach(rootId)
}
