import { extractAllCitedPapersFromTree, reconstructPICOFromPath } from './picoReconstruction.js';
import { savePhase2Entry } from './serialization.js';

export function buildPhase2EntryPoint(session, noveltyCheck = null) {
  const { pico, deepeningChoices } = reconstructPICOFromPath(session.rootNode, session.currentActiveNode);

  return {
    pico: {
      population: pico.population,
      exposure: pico.exposure,
      comparator: pico.comparator,
      outcome: pico.outcome,
      deepeningChoices
    },
    therapeuticArea: session.currentActiveNode.therapeuticArea,
    studyType: session.currentActiveNode.studyType,
    refinementTreeSessionId: session.sessionId,
    terminalNodeId: session.currentActiveNode.nodeId,
    citedPapers: extractAllCitedPapersFromTree(session.rootNode),
    noveltyCheck: noveltyCheck || null
  };
}

export function buildProposalHydration(session, entry, noveltyCheck, gap) {
  const { pico, deepeningChoices } = entry.pico;
  return {
    pico: {
      population: pico.population || '',
      exposure: pico.exposure || '',
      comparator: pico.comparator || '',
      outcome: pico.outcome || '',
      timeframe: ''
    },
    gap,
    refinementSessionId: session.sessionId,
    projectIntel: {
      checks: { novelty: noveltyCheck },
      researchCorpus: null
    },
    deepeningChoices
  };
}

export function transitionToPhase2Storage(session, entry) {
  savePhase2Entry(session.sessionId, entry);
  return entry;
}
