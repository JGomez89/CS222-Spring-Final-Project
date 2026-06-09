import {
  researchNovelty,
  refilterAndSynthesize
} from './noveltyAgent.js';
import { adaptNoveltyFromRaw, deriveNoveltyScore } from '../panel/adaptNovelty.js';

const PICO_KEYS = ['population', 'exposure', 'comparator', 'outcome'];

function trimPico(pico = {}) {
  return PICO_KEYS.reduce((acc, key) => {
    acc[key] = String(pico[key] || '').trim();
    return acc;
  }, {});
}

function picoFieldChanged(current, proposed, field) {
  return String(current[field] || '').trim() !== String(proposed[field] || '').trim();
}

function needsFreshResearch(currentPico, proposedPico, researchCorpus) {
  if (!researchCorpus?.pmids?.length) return true;
  return (
    picoFieldChanged(currentPico, proposedPico, 'population') ||
    picoFieldChanged(currentPico, proposedPico, 'exposure')
  );
}

export async function previewPivot({
  currentPico,
  proposedPico,
  studyType,
  therapeuticArea,
  rawIdea,
  currentNoveltyScore,
  priorWork = [],
  researchCorpus = null
}) {
  const safeCurrent = trimPico(currentPico);
  const safeProposed = trimPico(proposedPico);

  const currentScore =
    currentNoveltyScore ?? deriveNoveltyScore(priorWork, priorWork.length) ?? null;

  let proposedResult;
  try {
    if (needsFreshResearch(safeCurrent, safeProposed, researchCorpus)) {
      const research = await researchNovelty({
        pico: safeProposed,
        studyType,
        therapeuticArea,
        rawIdea
      });

      if (research.llmFallback) {
        proposedResult = adaptNoveltyFromRaw(research.llmFallback, { confidence: 'preview' });
      } else {
        const synthesis = await refilterAndSynthesize({
          pico: safeProposed,
          studyType,
          therapeuticArea,
          rawIdea,
          filteredPapers: research.filteredPapers,
          researchRunId: research.researchRunId,
          retrievalMeta: research.retrieval
        });
        proposedResult = adaptNoveltyFromRaw(synthesis, { confidence: 'preview' });
      }
    } else {
      const synthesis = await refilterAndSynthesize({
        pico: safeProposed,
        studyType,
        therapeuticArea,
        rawIdea,
        pmids: researchCorpus.pmids,
        researchRunId: researchCorpus.researchRunId
      });
      proposedResult = adaptNoveltyFromRaw(synthesis, { confidence: 'preview' });
    }
  } catch {
    proposedResult = null;
  }

  const proposedPriorWork = proposedResult?.check?.priorWork || [];
  const proposedScore = proposedResult?.check?.noveltyScore ?? null;
  const papersAdded = Math.max(0, proposedPriorWork.length - priorWork.length);
  const dataGapWarning = proposedPriorWork.length === 0;

  const scoreDelta =
    currentScore != null && proposedScore != null ? proposedScore - currentScore : null;

  const gapStatement =
    proposedResult?.check?.gapStatement ||
    proposedResult?.raw?.gapStatement ||
    'Preview gap statement unavailable.';

  return {
    currentScore,
    proposedScore,
    scoreDelta,
    papersAdded: papersAdded || proposedPriorWork.length,
    gapStatement,
    dataGapWarning,
    proposedPriorWork
  };
}
