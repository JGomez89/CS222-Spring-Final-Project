import { PICO_ELEMENT_ORDER } from './types.js';

const ELEMENT_TO_PICO_KEY = {
  P: 'population',
  I: 'exposure',
  C: 'comparator',
  O: 'outcome'
};

export function walkActivePath(rootNode) {
  const path = [];
  let node = rootNode;
  while (node) {
    if (node.isActive) path.push(node);
    const choice = node.studentChoice;
    if (!choice?.locked) break;
    const deepIdx = node.deepeningChoice?.subOptionIndex;
    const childKey = `${choice.optionIndex}_${deepIdx != null ? deepIdx : 'none'}`;
    const child = node.childNodes.get(childKey);
    if (!child || !child.isActive) break;
    node = child;
  }
  return path;
}

export function findLeafOfBranch(startNode) {
  let node = startNode;
  while (node) {
    const choice = node.studentChoice;
    if (!choice?.locked) return node;
    const deepIdx = node.deepeningChoice?.subOptionIndex;
    const childKey = `${choice.optionIndex}_${deepIdx != null ? deepIdx : 'none'}`;
    const child = node.childNodes.get(childKey);
    if (!child) return node;
    node = child;
  }
  return node;
}

export function isAncestorOf(ancestor, descendant) {
  let node = descendant?.parentNode;
  while (node) {
    if (node.nodeId === ancestor.nodeId) return true;
    node = node.parentNode;
  }
  return false;
}

export function reconstructPICOFromPath(rootNode, leafNode = null) {
  const path = leafNode ? [] : walkActivePath(rootNode);
  if (leafNode) {
    let node = leafNode;
    const stack = [];
    while (node) {
      stack.unshift(node);
      node = node.parentNode;
    }
    for (const n of stack) {
      if (n.studentChoice?.locked) path.push(n);
    }
  }

  const pico = {
    population: '',
    exposure: '',
    comparator: '',
    outcome: ''
  };
  const deepeningChoices = {};

  for (const node of path) {
    const key = ELEMENT_TO_PICO_KEY[node.picoElement];
    if (!key) continue;
    const choiceIdx = node.studentChoice?.optionIndex;
    const option = node.options[choiceIdx];
    if (option) pico[key] = option.label;
    const deepOpt = node.deepeningChoice != null && node.deepening?.options
      ? node.deepening.options[node.deepeningChoice.subOptionIndex]
      : null;
    if (deepOpt) deepeningChoices[key] = deepOpt.label;
  }

  return { pico, deepeningChoices, path };
}

export function extractAllCitedPapersFromTree(rootNode) {
  const seen = new Set();
  const papers = [];

  function visit(node) {
    if (!node) return;
    for (const opt of node.options || []) {
      for (const p of opt.citedPapers || []) {
        const key = p.pmid || p.id || p.doi;
        if (!key || seen.has(key)) continue;
        seen.add(key);
        papers.push(p);
      }
    }
    for (const child of node.childNodes.values()) visit(child);
  }

  visit(rootNode);
  return papers;
}

export function buildAncestorPathForChild(currentNode, optionIndex) {
  const option = currentNode.options[optionIndex];
  const deepeningLabel =
    currentNode.deepeningChoice != null && currentNode.deepening?.options
      ? currentNode.deepening.options[currentNode.deepeningChoice.subOptionIndex]?.label
      : undefined;

  return [
    ...currentNode.ancestorPath,
    {
      element: currentNode.picoElement,
      choiceLabel: option?.label || '',
      ...(deepeningLabel ? { deepeningLabel } : {})
    }
  ];
}
