const test = require('node:test');
const assert = require('node:assert/strict');
const { recoverFragments } = require('./recovery.js');

test('connects every fragment and returns the sorted inorder traversal', () => {
  const result = recoverFragments([
    { root: 8, left: 3, right: 10 },
    { root: 3, left: 1, right: 6 },
    { root: 10, left: null, right: 14 },
  ]);
  assert.equal(result.status, 'recovered');
  assert.equal(result.rootId, 8);
  assert.deepEqual(result.inorder, [1, 3, 6, 8, 10, 14]);
});

test('supports a three-node chain inside a fragment', () => {
  const result = recoverFragments([
    { root: 8, left: { id: 3, left: 1 } },
    { root: 1, left: null, right: 2 },
  ]);
  assert.equal(result.status, 'recovered');
  assert.equal(result.rootId, 8);
  assert.deepEqual(result.inorder, [1, 2, 3, 8]);
});

test('rejects a merge that breaks an ancestor ordering bound', () => {
  const result = recoverFragments([
    { root: 8, left: 3, right: 10 },
    { root: 3, left: 1, right: 9 },
    { root: 10, left: null, right: 14 },
  ]);
  assert.equal(result.status, 'impossible');
  assert.match(result.reason, /violates BST ordering/);
});

test('rejects disconnected, unused fragments', () => {
  const result = recoverFragments([
    { root: 8, left: 3, right: null },
    { root: 3, left: 1, right: null },
    { root: 20, left: null, right: null },
  ]);
  assert.equal(result.status, 'impossible');
  assert.match(result.reason, /possible starting root|disconnected/i);
});
