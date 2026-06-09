import { checkNovelty } from '../agents/noveltyAgent.js';

const DIM_TO_AXIS = { population: 'P', intervention: 'I', comparator: 'C', outcome: 'O' };

function scoreFromCloseness(closeness) {
  if (closeness === 'Exact') return 90;
  if (closeness === 'Adjacent') return 65;
  if (closeness === 'Distant') return 35;
  return 50;
}

export function deriveNoveltyScore(priorWork = [], papersFound = 0) {
  if (!priorWork.length || papersFound === 0) return null;
  const topScore = priorWork[0]?.relevanceScore ?? scoreFromCloseness(priorWork[0]?.closeness);
  const overlapPenalty = Math.round(topScore * 0.6 + Math.min(papersFound, 10) * 4);
  return Math.max(0, Math.min(100, 100 - overlapPenalty));
}

export function deriveSaturatedAxes(check = {}) {
  if (check.status === 'pass') return [];
  const dims = check.closestMatches?.[0]?.similarityDimensions;
  if (dims) {
    return Object.entries(dims)
      .filter(([, v]) => v)
      .map(([k]) => DIM_TO_AXIS[k])
      .filter(Boolean);
  }
  if (check.status === 'fail') return ['P', 'I', 'C', 'O'];
  return [];
}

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

export function adaptNoveltyFromRaw(raw, { confidence = 'live' } = {}) {
  const priorWork = raw.priorWork || [];
  const exactMatches = priorWork.filter((p) => (p.relevanceScore || 0) >= 85).length;
  const papersFound = exactMatches || priorWork.length;
  const gapParts = raw.gap?.remainingGap?.map((b) => b.text).filter(Boolean) || [];

  const check = {
    status: deriveStatus(papersFound),
    isHardBlock: false,
    papersFound,
    closestMatches: mapToClosestMatches(priorWork),
    gapDimension: 'Your study differs in population, exposure, comparator, or outcome emphasis.',
    gapStatement: gapParts.slice(0, 3).join(' ') || raw.gapStatement || '',
    confidence,
    runAt: Date.now(),
    priorWork,
    noveltyScore: deriveNoveltyScore(priorWork, papersFound),
    saturatedAxes: [],
    retrieval: raw.retrieval || null
  };
  check.saturatedAxes = deriveSaturatedAxes(check);

  return { check, raw };
}

export async function adaptNoveltyCheck(body, { confidence = 'live' } = {}) {
  const raw = await checkNovelty(body);
  return adaptNoveltyFromRaw(raw, { confidence });
}
