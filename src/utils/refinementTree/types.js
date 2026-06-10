/** @typedef {'P' | 'I' | 'C' | 'O'} PicoElement */

/** @typedef {{ element: PicoElement, choiceLabel: string, deepeningLabel?: string }} AncestorStep */

/**
 * @typedef {object} CitedPaper
 * @property {string} id
 * @property {string} authors
 * @property {number} year
 * @property {string} title
 * @property {string} [doi]
 * @property {string} [keyFinding]
 * @property {string} [pmid]
 */

/**
 * @typedef {object} RefinementOption
 * @property {number} index
 * @property {string} label
 * @property {string} justification
 * @property {CitedPaper[]} citedPapers
 */

/**
 * @typedef {object} DeepeningOption
 * @property {number} index
 * @property {string} label
 * @property {string} description
 */

/**
 * @typedef {object} DeepeningPrompt
 * @property {string} prompt
 * @property {DeepeningOption[]} options
 */

/**
 * @typedef {object} StudentChoice
 * @property {number} optionIndex
 * @property {number} timestamp
 * @property {boolean} locked
 */

/**
 * @typedef {object} DeepeningChoice
 * @property {number} subOptionIndex
 * @property {number} timestamp
 */

/**
 * @typedef {object} RefinementNode
 * @property {string} nodeId
 * @property {string} [pathHash]
 * @property {PicoElement} picoElement
 * @property {AncestorStep[]} ancestorPath
 * @property {string} therapeuticArea
 * @property {string} studyType
 * @property {string} mentorText
 * @property {RefinementOption[]} options
 * @property {DeepeningPrompt | null | undefined} deepening
 * @property {StudentChoice} [studentChoice]
 * @property {DeepeningChoice} [deepeningChoice]
 * @property {Map<string, RefinementNode>} childNodes
 * @property {RefinementNode | null} parentNode
 * @property {string | null} branchedFromNodeId
 * @property {boolean} isActive
 * @property {boolean} isAbandoned
 * @property {boolean} isTerminal
 * @property {number} createdAt
 * @property {number} lastAccessedAt
 * @property {{ node?: number, deepening?: number }} generationAttempts
 */

/**
 * @typedef {object} BranchingEvent
 * @property {number} timestamp
 * @property {string} nodeId
 * @property {string} branchedFrom
 * @property {number} optionIndex
 * @property {number} [deepeningIndex]
 */

/**
 * @typedef {object} RefinementTreeSession
 * @property {string} sessionId
 * @property {RefinementNode} rootNode
 * @property {RefinementNode} currentActiveNode
 * @property {Map<string, RefinementNode>} allVisitedNodes
 * @property {BranchingEvent[]} branchingHistory
 */

export const PICO_ELEMENT_ORDER = ['P', 'I', 'C', 'O'];

export const ELEMENT_LABELS = {
  P: 'Population',
  I: 'Intervention',
  C: 'Comparator',
  O: 'Outcome'
};

export const MAX_GENERATION_ATTEMPTS = 3;

export function getNextElement(current) {
  const idx = PICO_ELEMENT_ORDER.indexOf(current);
  if (idx < 0 || idx >= PICO_ELEMENT_ORDER.length - 1) return null;
  return PICO_ELEMENT_ORDER[idx + 1];
}

export function getChildKey(optionIndex, deepeningIndex) {
  const deep = deepeningIndex != null ? String(deepeningIndex) : 'none';
  return `${optionIndex}_${deep}`;
}

export function createEmptyNode(partial = {}) {
  const now = Date.now();
  return {
    nodeId: partial.nodeId || crypto.randomUUID(),
    pathHash: partial.pathHash || '',
    picoElement: partial.picoElement || 'P',
    ancestorPath: partial.ancestorPath || [],
    therapeuticArea: partial.therapeuticArea || '',
    studyType: partial.studyType || '',
    mentorText: partial.mentorText || '',
    options: partial.options || [],
    deepening: partial.deepening,
    studentChoice: partial.studentChoice,
    deepeningChoice: partial.deepeningChoice,
    childNodes: partial.childNodes || new Map(),
    parentNode: partial.parentNode ?? null,
    branchedFromNodeId: partial.branchedFromNodeId ?? null,
    isActive: partial.isActive ?? true,
    isAbandoned: partial.isAbandoned ?? false,
    isTerminal: partial.isTerminal ?? false,
    createdAt: partial.createdAt ?? now,
    lastAccessedAt: partial.lastAccessedAt ?? now,
    generationAttempts: partial.generationAttempts || { node: 0, deepening: 0 }
  };
}
