import { createEmptyNode } from './types.js';
import { restoreSessionFromStorage, saveSessionToStorage } from './serialization.js';

export function createRefinementSession({ sessionId, therapeuticArea, studyType, rootNode }) {
  const root = rootNode || createEmptyNode({
    picoElement: 'P',
    therapeuticArea,
    studyType,
    isActive: true
  });

  const session = {
    sessionId: sessionId || crypto.randomUUID(),
    rootNode: root,
    currentActiveNode: root,
    allVisitedNodes: new Map([[root.nodeId, root]]),
    branchingHistory: []
  };

  return session;
}

export function attachRootNode(session, nodeData) {
  const root = createEmptyNode({
    ...nodeData,
    picoElement: 'P',
    therapeuticArea: nodeData.therapeuticArea,
    studyType: nodeData.studyType,
    isActive: true
  });
  session.rootNode = root;
  session.currentActiveNode = root;
  session.allVisitedNodes = new Map([[root.nodeId, root]]);
  return session;
}

export function loadOrCreateSession(sessionId, createFn) {
  const restored = restoreSessionFromStorage(sessionId);
  if (restored) return restored;
  return createFn();
}

export function saveSession(session) {
  saveSessionToStorage(session);
  return session;
}
