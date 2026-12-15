// Offset cursors pinned to the time of the first page, so new posts do not
// shift later pages (from stacker.news, MIT; see THIRD_PARTY_NOTICES.md).
export function decodeCursor (cursor) {
  if (!cursor) return { offset: 0, time: new Date() }
  try {
    const res = JSON.parse(Buffer.from(cursor, 'base64').toString())
    const offset = Number(res.offset)
    const time = new Date(res.time)
    if (!Number.isSafeInteger(offset) || offset < 0 || Number.isNaN(time.getTime())) throw new Error()
    return { offset, time }
  } catch {
    return { offset: 0, time: new Date() }
  }
}

export function encodeCursor ({ offset, time }) {
  return Buffer.from(JSON.stringify({ offset, time })).toString('base64')
}

export function nextCursorEncoded (cursor, limit) {
  return encodeCursor({ ...cursor, offset: cursor.offset + limit })
}
