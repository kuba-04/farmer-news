// Ranking for posts and replies. stacker.news ranks by sats spent and zapped;
// Farmer News has free upvotes, so "hot" is a Hacker News style score: points
// (plus a little for discussion) that decay with age. Each store adapter
// implements these orders (SQL in api/stores/postgres/ranking.js).
// Hacker News uses 1.8; a smaller community posts less, so posts decay slower here
export const HOT_GRAVITY = 1.5

export function hotScore ({ upvotes, ncomments, createdAt }, at = new Date()) {
  const hours = Math.max((at - new Date(createdAt)) / 1000, 0) / 3600
  return (upvotes + ncomments * 0.25 + 1) / Math.pow(hours + 2, HOT_GRAVITY)
}

// compare two items in the given order (used by the in-memory store)
export function compareItems (sort, at) {
  const byNew = (a, b) => (b.createdAt - a.createdAt) || (b.id - a.id)
  switch (sort) {
    case 'NEW':
      return byNew
    case 'TOP':
      return (a, b) => (b.upvotes - a.upvotes) || (b.ncomments - a.ncomments) || byNew(a, b)
    case 'HOT':
    default:
      return (a, b) => (hotScore(b, at) - hotScore(a, at)) || (b.id - a.id)
  }
}
