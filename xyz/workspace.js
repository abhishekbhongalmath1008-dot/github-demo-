(function () {
  'use strict';
  const input = document.getElementById('fragments-input');
  const error = document.getElementById('input-error');
  const button = document.getElementById('recover-button');
  const samples = {
    valid: [
      { root: 8, left: 3, right: 10 },
      { root: 3, left: 1, right: 6 },
      { root: 10, left: null, right: 14 },
    ],
    conflict: [
      { root: 8, left: 3, right: 10 },
      { root: 3, left: 1, right: 9 },
      { root: 10, left: null, right: 14 },
    ],
    unused: [
      { root: 8, left: 3, right: null },
      { root: 3, left: 1, right: null },
      { root: 20, left: null, right: null },
    ],
  };

  function setExample(name) {
    input.value = JSON.stringify(samples[name], null, 2);
    error.hidden = true;
    error.textContent = '';
  }

  function showResult(result) {
    document.getElementById('empty-result').hidden = true;
    document.getElementById('recovery-result').hidden = false;
    const state = document.getElementById('result-state');
    const title = document.getElementById('result-title');
    const description = document.getElementById('result-description');
    const icon = document.getElementById('result-icon');
    const successData = document.getElementById('result-data');
    const impossibleData = document.getElementById('impossible-data');

    if (result.status === 'recovered') {
      state.textContent = 'VALID BST';
      state.classList.remove('state-error');
      title.textContent = 'Index recovered';
      description.textContent = `${result.inorder.length} student IDs · all ${result.fragmentCount} fragments connected`;
      icon.textContent = '✓';
      icon.classList.remove('result-icon-error');
      successData.hidden = false;
      impossibleData.hidden = true;
      document.getElementById('merged-root').textContent = result.rootId;
      document.getElementById('inorder-output').textContent = result.inorder.join('  →  ');
      document.getElementById('tree-output').textContent = formatTree(result.tree);
    } else {
      state.textContent = 'IMPOSSIBLE';
      state.classList.add('state-error');
      title.textContent = 'Index could not be recovered';
      description.textContent = 'The fragments do not form one valid BST.';
      icon.textContent = '!';
      icon.classList.add('result-icon-error');
      successData.hidden = true;
      impossibleData.hidden = false;
      document.getElementById('failure-note').textContent = result.reason;
    }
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

  async function recover() {
    error.hidden = true;
    error.textContent = '';
    let fragments;
    try {
      fragments = JSON.parse(input.value);
    } catch (parseError) {
      error.textContent = `Invalid JSON: ${parseError.message}`;
      error.hidden = false;
      return;
    }
    const originalLabel = button.textContent;
    button.disabled = true;
    button.textContent = 'Checking fragments…';
    try {
      const response = await fetch('/api/recover', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ fragments }),
      });
      const result = await response.json();
      showResult(result);
    } catch {
      showResult({ status: 'impossible', reason: 'The recovery service could not be reached. Check that the app server is running and try again.' });
    } finally {
      button.disabled = false;
      button.textContent = originalLabel;
    }
  }

  button.addEventListener('click', recover);
  document.getElementById('sample-button').addEventListener('click', () => { setExample('valid'); recover(); });
  document.querySelectorAll('[data-scenario]').forEach((scenario) => {
    scenario.addEventListener('click', () => { setExample(scenario.dataset.scenario); recover(); });
  });
  input.addEventListener('keydown', (event) => {
    if ((event.metaKey || event.ctrlKey) && event.key === 'Enter') recover();
  });
})();
