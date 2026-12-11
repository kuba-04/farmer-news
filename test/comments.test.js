import { test } from 'node:test'
import assert from 'node:assert/strict'
import { buildCommentTree } from '@/lib/comments'

test('replies nest under their parents in order', () => {
  const comments = [
    { id: '2', parentId: '1' },
    { id: '3', parentId: '2' },
    { id: '4', parentId: '1' },
    { id: '5', parentId: '3' }
  ]
  const tree = buildCommentTree('1', comments)
  assert.deepEqual(tree.map(c => c.id), ['2', '4'])
  assert.equal(tree[0].replies[0].id, '3')
  assert.equal(tree[0].replies[0].replies[0].id, '5')
  assert.deepEqual(tree[1].replies, [])
})

test('a post with no replies has an empty tree', () => {
  assert.deepEqual(buildCommentTree('1', []), [])
})
