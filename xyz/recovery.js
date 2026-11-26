(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.BSTRecovery = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  function impossible(reason) {
    return { status: 'impossible', reason };
  }

  function isId(value) {
    return Number.isSafeInteger(value);
  }

  function recoverFragments(fragments) {
    if (!Array.isArray(fragments) || fragments.length === 0) {
      return impossible('Provide at least one fragment to begin recovery.');
    }

    const byRoot = new Map();
    const leafParents = new Map();
    for (let index = 0; index < fragments.length; index += 1) {
      const fragment = fragments[index];
      if (!fragment || typeof fragment !== 'object' || Array.isArray(fragment)) {
        return impossible(`Fragment ${index + 1} must be an object with root, left, and right fields.`);
      }
      const rootId = fragment.root;
      if (!isId(rootId)) return impossible(`Fragment ${index + 1} must have an integer root ID.`);
      if (byRoot.has(rootId)) {
        return impossible(`Root ID ${rootId} is repeated. Each fragment must have a unique root ID.`);
      }

      let nodeCount = 1;
      let shapeError = null;
      function parseChild(child) {
        if (child === null || child === undefined) return null;
        if (isId(child)) {
          nodeCount += 1;
          return { id: child, left: null, right: null };
        }
        if (!child || typeof child !== 'object' || Array.isArray(child) || !isId(child.id)) {
          shapeError = `Fragment ${index + 1} must use integer IDs, nested { "id": ... } nodes, or null for missing children.`;
          return null;
        }
        nodeCount += 1;
        return { id: child.id, left: parseChild(child.left), right: parseChild(child.right) };
      }
      const tree = { id: rootId, left: parseChild(fragment.left), right: parseChild(fragment.right) };
      if (shapeError) return impossible(shapeError);
      if (nodeCount > 3) return impossible(`Fragment ${index + 1} contains more than three nodes.`);

      const ids = new Set();
      function validateLocal(node, min, max) {
        if (!node) return true;
        if (ids.has(node.id)) return false;
        ids.add(node.id);
        if ((min !== null && node.id <= min) || (max !== null && node.id >= max)) return false;
        return validateLocal(node.left, min, node.id) && validateLocal(node.right, node.id, max);
      }
      if (!validateLocal(tree, null, null)) {
        return impossible(`Fragment ${index + 1} repeats an ID or violates the BST ordering rule.`);
      }
      byRoot.set(rootId, tree);

      function collectLeaves(node) {
        if (!node) return;
        if (!node.left && !node.right) {
          // A one-node fragment's root is not a connection to itself.
          if (node.id !== rootId) {
            const parents = leafParents.get(node.id) || [];
            parents.push(rootId);
            leafParents.set(node.id, parents);
          }
          return;
        }
        collectLeaves(node.left);
        collectLeaves(node.right);
      }
      collectLeaves(tree);
    }

    const roots = [...byRoot.keys()].filter((id) => !leafParents.has(id));
    if (roots.length !== 1) {
      return impossible(roots.length === 0
        ? 'No starting root was found. The fragments may form a cycle or contain no valid connection.'
        : 'The fragments are disconnected: more than one possible starting root was found.');
    }

    for (const rootId of byRoot.keys()) {
      if (rootId === roots[0]) continue;
      const parents = leafParents.get(rootId) || [];
      if (parents.length === 0) return impossible(`Fragment rooted at ${rootId} is disconnected; no leaf has that ID.`);
      if (parents.length > 1) return impossible(`Fragment rooted at ${rootId} is referenced by multiple leaves.`);
    }

    const used = new Set();
    function expand(rootId) {
      if (used.has(rootId)) throw new Error(`Fragment rooted at ${rootId} would be used more than once or create a cycle.`);
      used.add(rootId);
      const fragmentTree = byRoot.get(rootId);
      function cloneAndExpand(node) {
        if (!node) return null;
        const copy = { id: node.id, left: cloneAndExpand(node.left), right: cloneAndExpand(node.right) };
        if (!copy.left && !copy.right && copy.id !== rootId && byRoot.has(copy.id)) {
          const graft = expand(copy.id);
          copy.left = graft.left;
          copy.right = graft.right;
        }
        return copy;
      }
      return cloneAndExpand(fragmentTree);
    }

    let tree;
    try {
      tree = expand(roots[0]);
    } catch (error) {
      return impossible(error.message);
    }
    if (used.size !== fragments.length) {
      const unused = [...byRoot.keys()].filter((id) => !used.has(id));
      return impossible(`Unused fragment${unused.length === 1 ? '' : 's'} remain (root ID${unused.length === 1 ? '' : 's'} ${unused.join(', ')}). The pieces do not form one connected tree.`);
    }

    const inorder = [];
    function checkAndTraverse(node, min, max) {
      if (!node) return null;
      if ((min !== null && node.id <= min) || (max !== null && node.id >= max)) return node.id;
      const badLeft = checkAndTraverse(node.left, min, node.id);
      if (badLeft !== null) return badLeft;
      inorder.push(node.id);
      return checkAndTraverse(node.right, node.id, max);
    }
    const invalidId = checkAndTraverse(tree, null, null);
    if (invalidId !== null) {
      return impossible(`Combined tree violates BST ordering at student ID ${invalidId}; every subtree must respect its ancestors.`);
    }
    return { status: 'recovered', rootId: tree.id, tree, inorder, fragmentCount: used.size };
  }

  function formatTree(node, prefix = '', isTail = true, isRoot = true) {
    if (!node) return '';
    let output = isRoot ? String(node.id) : `${prefix}${isTail ? '└── ' : '├── '}${node.id}`;
    const children = [node.left, node.right].filter(Boolean);
    const childPrefix = isRoot ? '' : `${prefix}${isTail ? '    ' : '│   '}`;
    children.forEach((child, index) => {
      output += `\n${formatTree(child, childPrefix, index === children.length - 1, false)}`;
    });
    return output;
  }

  return { recoverFragments, formatTree };
});
