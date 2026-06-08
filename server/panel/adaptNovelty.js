import { checkNovelty } from '../agents/noveltyAgent.js';

function mapToClosestMatches(priorWork = []) {
  return priorWork.slice(0, 3).map((p) => ({
    title: p.title || 'Untitled',
    journal: p.journal || 'Unknown',
    year: p.year || 0,
    similarityDimensions: {
      population: p.relevanceScore >= 70,
      intervention: p.relevanceScore >= 80,
      comparator: p.relevanceScore >= 60,
      outcome: p.relevanceScore >= 65
    },
    differentiatorNote: p.relevanceRationale || p.summary || ''
  }));
}

function deriveStatus(papersFound) {
  if (papersFound < 3) return 'pass';
  if (papersFound <= 6) return 'warn';
  return 'fail';
}

export async function adaptNoveltyCheck(body, { confidence = 'live' } = {}) {
  const raw = await checkNovelty(body);
  const priorWork = raw.priorWork || [];
  const exactMatches = priorWork.filter((p) => (p.relevanceScore || 0) >= 85).length;
  const papersFound = exactMatches || priorWork.length;
  const gapParts = raw.gap?.remainingGap?.map((b) => b.text).filter(Boolean) || [];

  return {
    check: {
      status: deriveStatus(papersFound),
      isHardBlock: false,
      papersFound,
      closestMatches: mapToClosestMatches(priorWork),
      gapDimension: 'Your study differs in population, exposure, comparator, or outcome emphasis.',
      gapStatement: gapParts.slice(0, 3).join(' ') || raw.gapStatement || '',
      confidence,
      runAt: Date.now(),
      priorWork
    },
    raw
  };
}
