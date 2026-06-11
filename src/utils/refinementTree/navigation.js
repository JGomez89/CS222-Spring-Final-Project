import {
  createEmptyNode,
  getChildKey,
  getNextElement,
  MAX_GENERATION_ATTEMPTS
} from './types.js';
import { buildAncestorPathForChild, findLeafOfBranch, isAncestorOf, walkActivePath } from './picoReconstruction.js';
import { saveSessionToStorage } from './serialization.js';

export function selectOption(node, optionIndex) {
  if (node.studentChoice?.locked) return node;
  node.studentChoice = {
    optionIndex,
    timestamp: Date.now(),
    locked: false
  };
  node.lastAccessedAt = Date.now();
  return node;
}

export function lockDeepeningChoice(node, subOptionIndex) {
  node.deepeningChoice = { subOptionIndex, timestamp: Date.now() };
  node.lastAccessedAt = Date.now();
  return node;
}

export function canRetryGeneration(node, kind = 'node') {
  const attempts = node.generationAttempts?.[kind] ?? 0;
  return attempts < MAX_GENERATION_ATTEMPTS;
}

export function incrementGenerationAttempt(node, kind = 'node') {
  if (!node.generationAttempts) node.generationAttempts = { node: 0, deepening: 0 };
  node.generationAttempts[kind] = (node.generationAttempts[kind] || 0) + 1;
}

export function applyDeepeningResult(node, deepeningResult) {
  node.deepening = deepeningResult;
  node.lastAccessedAt = Date.now();
  return node;
}

export function registerChildNode(session, parentNode, optionIndex, deepeningIndex, childData) {
  const childKey = getChildKey(optionIndex, deepeningIndex);

  parentNode.studentChoice = {
    optionIndex,
    timestamp: Date.now(),
    locked: true
  };
  if (deepeningIndex != null) {
    parentNode.deepeningChoice = { subOptionIndex: deepeningIndex, timestamp: Date.now() };
  }

  const nextElement = getNextElement(parentNode.picoElement);
  const child = createEmptyNode({
    ...childData,
    picoElement: nextElement || parentNode.picoElement,
    ancestorPath: buildAncestorPathForChild(parentNode, optionIndex),
    therapeuticArea: parentNode.therapeuticArea,
    studyType: parentNode.studyType,
    parentNode,
    isActive: true,
    isAbandoned: false,
    isTerminal: false
  });

  parentNode.childNodes.set(childKey, child);
  session.allVisitedNodes.set(child.nodeId, child);
  session.branchingHistory.push({
    timestamp: Date.now(),
    nodeId: child.nodeId,
    branchedFrom: parentNode.nodeId,
    optionIndex,
    ...(deepeningIndex != null ? { deepeningIndex } : {})
  });

  session.currentActiveNode = child;
  child.lastAccessedAt = Date.now();
  return child;
}

export function restoreCachedChild(session, parentNode, optionIndex, deepeningIndex) {
  const childKey = getChildKey(optionIndex, deepeningIndex);
  const cached = parentNode.childNodes.get(childKey);
  if (!cached) return null;

  parentNode.studentChoice = {
    optionIndex,
    timestamp: Date.now(),
    locked: true
  };
  if (deepeningIndex != null) {
    parentNode.deepeningChoice = { subOptionIndex: deepeningIndex, timestamp: Date.now() };
  }

  cached.isActive = true;
  cached.isAbandoned = false;
  cached.lastAccessedAt = Date.now();
  session.currentActiveNode = findLeafOfBranch(cached);
  session.currentActiveNode.lastAccessedAt = Date.now();
  return cached;
}

export function restoreHistoricalBranch(session, targetNodeId) {
  const targetNode = session.allVisitedNodes.get(targetNodeId);
  if (!targetNode) return session;

  const currentPath = walkActivePath(session.rootNode);

  for (const node of currentPath) {
    if (node.nodeId === targetNodeId) continue;
    if (!isAncestorOf(node, targetNode)) {
      node.isActive = false;
      node.isAbandoned = true;
      node.branchedFromNodeId = targetNode.parentNode?.nodeId || null;
    }
  }

  function activateSubtree(node) {
    node.isActive = true;
    node.isAbandoned = false;
    node.branchedFromNodeId = null;
    node.lastAccessedAt = Date.now();
    if (node.studentChoice?.locked) {
      const deepIdx = node.deepeningChoice?.subOptionIndex;
      const childKey = getChildKey(node.studentChoice.optionIndex, deepIdx);
      const child = node.childNodes.get(childKey);
      if (child?.isActive) activateSubtree(child);
    }
  }

  let walk = targetNode;
  const chain = [];
  while (walk) {
    chain.unshift(walk);
    walk = walk.parentNode;
  }
  for (const n of chain) {
    n.isActive = true;
    n.isAbandoned = false;
  }
  activateSubtree(targetNode);

  session.currentActiveNode = targetNode;
  targetNode.lastAccessedAt = Date.now();
  return session;
}

export function markTerminalOnOLock(node) {
  if (node.picoElement === 'O' && node.studentChoice?.locked) {
    node.isTerminal = true;
  }
  return node;
}

export function persistSession(session) {
  saveSessionToStorage(session);
  return session;
}
