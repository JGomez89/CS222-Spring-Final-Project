import { callLLM } from './llmClient.js';
import { formatGapForPayload, formatGapForPrompt } from '../utils/gapFormat.js';

const PIVOT_PROMPT_SYSTEM = `You help researchers articulate a custom pivot direction for an observational study in TriNetX.
Given the project idea, PICO, research gap, prior work, and which axes are marked for pivot, return strict JSON:
{ "prompt": "1-2 sentences describing a concrete pivot direction" }

Rules:
- Focus on what to change (population, exposure, comparator, or outcome) and why, aligned with the remaining research gap.
- Respect pinned axes — do not suggest changing hard-pinned components.
- Prefer EHR-measurable, clinically coherent alternatives that reduce overlap with prior work.
- Be specific and actionable, not generic.
- Output only valid JSON.`;

function trimPico(pico = {}) {
  return {
    population: String(pico.population || '').trim(),
    exposure: String(pico.exposure || '').trim(),
    comparator: String(pico.comparator || '').trim(),
    outcome: String(pico.outcome || '').trim()
  };
}

function summarizePriorWork(priorWork = [], limit = 5) {
  return (priorWork || []).slice(0, limit).map((paper) => ({
    title: paper.title || paper.name || '',
    relevance: paper.relevanceScore ?? paper.score,
    snippet: String(paper.abstract || paper.summary || '').slice(0, 200)
  }));
}

function buildFallbackPrompt({ gap, pivotAxes = [], pico }) {
  const remaining =
    gap?.remainingGap?.map((b) => b.text).filter(Boolean).join(' ') ||
    'the identified research gap';
  const pivotList = pivotAxes.length ? pivotAxes.join(', ') : 'outcome';
  const outcome = String(pico?.outcome || '').trim();
  if (pivotAxes.includes('outcome') || !pivotAxes.length) {
    return `Pivot the outcome toward a more EHR-capturable endpoint that directly addresses ${remaining.slice(0, 120)}${remaining.length > 120 ? '…' : ''}, while keeping the current population and exposure framing.`;
  }
  return `Refine the ${pivotList} to better address ${remaining.slice(0, 120)}${remaining.length > 120 ? '…' : ''}, preserving coherence with the current ${outcome ? 'outcome focus' : 'study design'}.`;
}

export async function suggestPivotPrompt({
  rawIdea,
  pico,
  studyType,
  therapeuticArea,
  gap,
  priorWork,
  pinnedAxes,
  softPinnedAxes,
  softPinnedValues,
  pivotAxes
}) {
  const safePico = trimPico(pico);
  const gapPayload = formatGapForPayload(gap);
  const gapNarrative = formatGapForPrompt(gap);
  const safePinned = Array.isArray(pinnedAxes) ? pinnedAxes : [];
  const safePivot = Array.isArray(pivotAxes) ? pivotAxes : [];
  const safeSoftPinned = Array.isArray(softPinnedAxes) ? softPinnedAxes : [];
  const safeSoftPinnedValues =
    softPinnedValues && typeof softPinnedValues === 'object' ? softPinnedValues : {};

  const payload = {
    rawIdea: String(rawIdea || '').trim(),
    pico: safePico,
    studyType,
    therapeuticArea,
    gap: gapPayload,
    gapNarrative,
    priorWork: summarizePriorWork(priorWork),
    pinnedAxes: safePinned,
    softPinnedAxes: safeSoftPinned,
    softPinnedValues: safeSoftPinnedValues,
    pivotAxes: safePivot
  };

  let parsed = null;
  try {
    parsed = await callLLM({
      system: PIVOT_PROMPT_SYSTEM,
      user: JSON.stringify(payload, null, 2),
      responseFormat: 'json',
      maxTokens: 500
    });
  } catch {
    parsed = null;
  }

  const prompt = String(parsed?.prompt || '').trim();
  if (prompt) {
    return { prompt };
  }

  return {
    prompt: buildFallbackPrompt({ gap, pivotAxes: safePivot, pico: safePico })
  };
}
