import { createEmptyNode } from './types.js';

const STORAGE_PREFIX = 'phase1_refinement_';
const PHASE2_PREFIX = 'phase2_entry_';

export function refinementStorageKey(sessionId) {
  return `${STORAGE_PREFIX}${sessionId}`;
}

export function phase2EntryStorageKey(sessionId) {
  return `${PHASE2_PREFIX}${sessionId}`;
}

function serializeNode(node) {
  const childKeyMap = {};
  for (const [key, child] of node.childNodes.entries()) {
    childKeyMap[key] = child.nodeId;
  }
  return {
    nodeId: node.nodeId,
    pathHash: node.pathHash,
    picoElement: node.picoElement,
    ancestorPath: node.ancestorPath,
    therapeuticArea: node.therapeuticArea,
    studyType: node.studyType,
    mentorText: node.mentorText,
    options: node.options,
    deepening: node.deepening === undefined ? '__undefined__' : node.deepening,
    studentChoice: node.studentChoice,
    deepeningChoice: node.deepeningChoice,
    parentId: node.parentNode?.nodeId || null,
    childKeyMap,
    branchedFromNodeId: node.branchedFromNodeId,
    isActive: node.isActive,
    isAbandoned: node.isAbandoned,
    isTerminal: node.isTerminal,
    createdAt: node.createdAt,
    lastAccessedAt: node.lastAccessedAt,
    generationAttempts: node.generationAttempts
  };
}

function deserializeNode(record, nodeMap) {
  const deepening =
    record.deepening === '__undefined__' ? undefined : record.deepening;

  const node = createEmptyNode({
    nodeId: record.nodeId,
    pathHash: record.pathHash,
    picoElement: record.picoElement,
    ancestorPath: record.ancestorPath,
    therapeuticArea: record.therapeuticArea,
    studyType: record.studyType,
    mentorText: record.mentorText,
    options: record.options,
    deepening,
    studentChoice: record.studentChoice,
    deepeningChoice: record.deepeningChoice,
    branchedFromNodeId: record.branchedFromNodeId,
    isActive: record.isActive,
    isAbandoned: record.isAbandoned,
    isTerminal: record.isTerminal,
    createdAt: record.createdAt,
    lastAccessedAt: record.lastAccessedAt,
    generationAttempts: record.generationAttempts,
    childNodes: new Map(),
    parentNode: null
  });

  nodeMap.set(node.nodeId, node);
  return node;
}

function wireNodePointers(allRecords, nodeMap) {
  for (const record of allRecords) {
    const node = nodeMap.get(record.nodeId);
    if (!node) continue;

    if (record.parentId) {
      node.parentNode = nodeMap.get(record.parentId) || null;
    }

    const childKeyMap = record.childKeyMap || {};
    for (const [key, childId] of Object.entries(childKeyMap)) {
      const child = nodeMap.get(childId);
      if (child) node.childNodes.set(key, child);
    }
  }
}

export function serializeSession(session) {
  const allNodes = Array.from(session.allVisitedNodes.values()).map(serializeNode);
  return {
    sessionId: session.sessionId,
    rootNodeId: session.rootNode.nodeId,
    currentActiveNodeId: session.currentActiveNode.nodeId,
    allNodes,
    branchingHistory: session.branchingHistory
  };
}

export function deserializeSession(data) {
  if (!data?.allNodes?.length) return null;

  const nodeMap = new Map();
  for (const record of data.allNodes) {
    deserializeNode(record, nodeMap);
  }
  wireNodePointers(data.allNodes, nodeMap);

  const rootNode = nodeMap.get(data.rootNodeId);
  const currentActiveNode = nodeMap.get(data.currentActiveNodeId);
  if (!rootNode || !currentActiveNode) return null;

  return {
    sessionId: data.sessionId,
    rootNode,
    currentActiveNode,
    allVisitedNodes: nodeMap,
    branchingHistory: data.branchingHistory || []
  };
}

export function saveSessionToStorage(session) {
  const key = refinementStorageKey(session.sessionId);
  localStorage.setItem(key, JSON.stringify(serializeSession(session)));
}

export function restoreSessionFromStorage(sessionId) {
  try {
    const raw = localStorage.getItem(refinementStorageKey(sessionId));
    if (!raw) return null;
    return deserializeSession(JSON.parse(raw));
  } catch {
    return null;
  }
}

export function savePhase2Entry(sessionId, entry) {
  localStorage.setItem(phase2EntryStorageKey(sessionId), JSON.stringify(entry));
}

export function loadPhase2Entry(sessionId) {
  try {
    const raw = localStorage.getItem(phase2EntryStorageKey(sessionId));
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}
