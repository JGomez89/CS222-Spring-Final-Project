import assert from 'node:assert/strict';
import { describe, it, beforeEach, afterEach } from 'node:test';
import { createRefinementSession } from './session.js';
import {
  serializeSession,
  deserializeSession,
  saveSessionToStorage,
  restoreSessionFromStorage
} from './serialization.js';
import {
  selectOption,
  registerChildNode,
  restoreCachedChild,
  restoreHistoricalBranch,
  applyDeepeningResult,
  canRetryGeneration,
  incrementGenerationAttempt
} from './navigation.js';
import { reconstructPICOFromPath, extractAllCitedPapersFromTree } from './picoReconstruction.js';
import { createEmptyNode, getChildKey } from './types.js';
import { computeBranchGraphLayout, buildEdgePath } from './branchGraphLayout.js';

function makeNode(partial) {
  return createEmptyNode({
    mentorText: 'Mentor text',
    options: [
      { index: 0, label: 'Opt A', justification: 'A', citedPapers: [{ id: '1', pmid: '1', authors: 'Smith', year: 2020, title: 'T1' }] },
      { index: 1, label: 'Opt B', justification: 'B', citedPapers: [] },
      { index: 2, label: 'Opt C', justification: 'C', citedPapers: [{ id: '2', pmid: '2', authors: 'Jones', year: 2021, title: 'T2' }] }
    ],
    ...partial
  });
}

describe('refinementTree serialization', () => {
  it('round-trips childKeyMap and childNodes Map', () => {
    const session = createRefinementSession({ therapeuticArea: 'Endocrine', studyType: 'tte' });
    const root = makeNode({ picoElement: 'P', therapeuticArea: 'Endocrine', studyType: 'tte' });
    session.rootNode = root;
    session.currentActiveNode = root;
    session.allVisitedNodes = new Map([[root.nodeId, root]]);

    const child = registerChildNode(session, root, 0, null, {
      mentorText: 'I mentor',
      options: makeNode({}).options,
      picoElement: 'I'
    });
    assert.equal(child.picoElement, 'I');
    assert.equal(root.childNodes.get(getChildKey(0, null))?.nodeId, child.nodeId);

    const serialized = serializeSession(session);
    const restored = deserializeSession(serialized);
    assert.ok(restored);
    assert.equal(restored.allVisitedNodes.size, 2);
    const restoredRoot = restored.rootNode;
    const restoredChild = restoredRoot.childNodes.get(getChildKey(0, null));
    assert.ok(restoredChild);
    assert.equal(restoredChild.parentNode?.nodeId, restoredRoot.nodeId);
    assert.equal(restored.currentActiveNode.nodeId, child.nodeId);
  });
});

describe('refinementTree navigation', () => {
  it('restores cached child without new node', () => {
    const session = createRefinementSession({ therapeuticArea: 'X', studyType: 'tte' });
    const root = makeNode({ picoElement: 'P' });
    session.rootNode = root;
    session.currentActiveNode = root;
    session.allVisitedNodes = new Map([[root.nodeId, root]]);

    registerChildNode(session, root, 1, null, { mentorText: 'child', options: makeNode({}).options });
    root.studentChoice = undefined;

    const cached = restoreCachedChild(session, root, 1, null);
    assert.ok(cached);
    assert.equal(session.allVisitedNodes.size, 2);
    assert.equal(root.studentChoice.locked, true);
  });

  it('hides deepen after null deepening cached', () => {
    const node = makeNode({ picoElement: 'P' });
    selectOption(node, 0);
    applyDeepeningResult(node, null);
    assert.equal(node.deepening, null);
  });

  it('caps generation attempts at 3', () => {
    const node = makeNode({});
    assert.equal(canRetryGeneration(node, 'node'), true);
    incrementGenerationAttempt(node, 'node');
    incrementGenerationAttempt(node, 'node');
    incrementGenerationAttempt(node, 'node');
    assert.equal(canRetryGeneration(node, 'node'), false);
  });

  it('restoreHistoricalBranch focuses the clicked node and partial PICO', () => {
    const session = createRefinementSession({ therapeuticArea: 'X', studyType: 'tte' });
    const root = makeNode({
      picoElement: 'P',
      options: [
        { index: 0, label: 'Adults with T2D', justification: '', citedPapers: [] },
        { index: 1, label: 'Other', justification: '', citedPapers: [] },
        { index: 2, label: 'C', justification: '', citedPapers: [] }
      ]
    });
    session.rootNode = root;
    session.allVisitedNodes = new Map([[root.nodeId, root]]);

    const child = registerChildNode(session, root, 0, null, {
      picoElement: 'I',
      mentorText: '',
      options: [
        { index: 0, label: 'Semaglutide', justification: '', citedPapers: [] },
        { index: 1, label: 'B', justification: '', citedPapers: [] },
        { index: 2, label: 'C', justification: '', citedPapers: [] }
      ]
    });
    child.studentChoice = { optionIndex: 0, timestamp: Date.now(), locked: true };

    restoreHistoricalBranch(session, root.nodeId);
    assert.equal(session.currentActiveNode.nodeId, root.nodeId);

    const { pico } = reconstructPICOFromPath(root, root);
    assert.equal(pico.population, 'Adults with T2D');
    assert.equal(pico.exposure, '');
  });
});

describe('refinementTree pico reconstruction', () => {
  it('reconstructs PICO from active path', () => {
    const session = createRefinementSession({ therapeuticArea: 'X', studyType: 'tte' });
    const root = makeNode({
      picoElement: 'P',
      options: [
        { index: 0, label: 'Adults with T2D', justification: '', citedPapers: [] },
        { index: 1, label: 'B', justification: '', citedPapers: [] },
        { index: 2, label: 'C', justification: '', citedPapers: [] }
      ]
    });
    session.rootNode = root;
    session.allVisitedNodes = new Map([[root.nodeId, root]]);

    const child = registerChildNode(session, root, 0, null, {
      picoElement: 'I',
      mentorText: '',
      options: [
        { index: 0, label: 'Semaglutide', justification: '', citedPapers: [] },
        { index: 1, label: 'B', justification: '', citedPapers: [] },
        { index: 2, label: 'C', justification: '', citedPapers: [] }
      ]
    });
    child.studentChoice = { optionIndex: 0, timestamp: Date.now(), locked: true };

    const { pico } = reconstructPICOFromPath(root);
    assert.equal(pico.population, 'Adults with T2D');
    assert.equal(pico.exposure, 'Semaglutide');
  });

  it('dedupes cited papers across tree', () => {
    const root = makeNode({ picoElement: 'P' });
    const child = makeNode({
      picoElement: 'I',
      options: [{ index: 0, label: 'X', justification: '', citedPapers: [{ id: '1', pmid: '1', authors: 'A', year: 2020, title: 'T' }] }]
    });
    root.childNodes.set('0_none', child);
    const papers = extractAllCitedPapersFromTree(root);
    assert.equal(papers.length, 2);
  });
});

describe('branchGraphLayout', () => {
  it('lays out a linear path on one lane', () => {
    const root = makeNode({ picoElement: 'P' });
    const child = makeNode({ picoElement: 'I', parentNode: root });
    root.childNodes.set(getChildKey(0, null), child);

    const layout = computeBranchGraphLayout(root);
    assert.equal(layout.nodes.length, 2);
    assert.equal(layout.edges.length, 1);
    assert.equal(layout.nodes[0].lane, 0);
    assert.equal(layout.nodes[1].lane, 0);
    assert.equal(layout.nodes[1].depth, 1);
  });

  it('assigns sibling branches to separate lanes', () => {
    const root = makeNode({ picoElement: 'P' });
    const childA = makeNode({ picoElement: 'I', parentNode: root, isActive: true });
    const childB = makeNode({ picoElement: 'I', parentNode: root, isAbandoned: true, isActive: false });
    root.childNodes.set(getChildKey(0, null), childA);
    root.childNodes.set(getChildKey(1, null), childB);

    const layout = computeBranchGraphLayout(root);
    assert.equal(layout.nodes.length, 3);
    assert.equal(layout.edges.length, 2);
    assert.equal(layout.nodes[0].lane, 0);
    assert.equal(layout.nodes[1].lane, 0);
    assert.equal(layout.nodes[2].lane, 1);
    assert.ok(layout.edges.some((e) => e.toId === childB.nodeId && e.abandoned));
  });

  it('builds bent paths when lanes differ', () => {
    const parent = { x: 16, y: 16, lane: 0 };
    const child = { x: 44, y: 56, lane: 1 };
    const path = buildEdgePath(parent, child);
    assert.match(path, /^M 16 21/);
    assert.match(path, /L 44 36 L 44 51/);
  });
});

describe('refinementTree localStorage', () => {
  const mockStorage = {};

  beforeEach(() => {
    global.localStorage = {
      getItem: (k) => mockStorage[k] ?? null,
      setItem: (k, v) => { mockStorage[k] = v; },
      removeItem: (k) => { delete mockStorage[k]; }
    };
  });

  afterEach(() => {
    Object.keys(mockStorage).forEach((k) => delete mockStorage[k]);
  });

  it('saves and restores via localStorage key', () => {
    const session = createRefinementSession({ sessionId: 'sess-1', therapeuticArea: 'X', studyType: 'tte' });
    const root = makeNode({ picoElement: 'P' });
    session.rootNode = root;
    session.currentActiveNode = root;
    session.allVisitedNodes = new Map([[root.nodeId, root]]);

    saveSessionToStorage(session);
    const restored = restoreSessionFromStorage('sess-1');
    assert.ok(restored);
    assert.equal(restored.sessionId, 'sess-1');
    assert.equal(restored.rootNode.picoElement, 'P');
  });
});
