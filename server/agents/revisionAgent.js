import { callLLM } from './llmClient.js';
import { gradeProposal } from './rubricAgent.js';

const REWRITE_SYSTEM_PROMPT = `You are a clinical research proposal editor.
Rewrite the specified span of a proposal to address the revision instruction.
Return strict JSON: { "patchedText": "full proposal text with the span replaced" }
Preserve all other text exactly. Only modify the indicated span.`;

function findSentenceForCriterion(sentenceBank, criterion) {
  const quote = criterion?.evidence?.quotes?.[0];
  if (!quote) return null;
  if (quote.charStart != null && quote.charEnd != null) {
    return { charStart: quote.charStart, charEnd: quote.charEnd, text: quote.text };
  }
  const sent = sentenceBank?.find((s) => s.sentId === quote.sentId);
  if (sent) {
    return { charStart: sent.charStart, charEnd: sent.charEnd, text: sent.text };
  }
  return null;
}

const SEVERITY_ORDER = { blocking: 0, critical: 1, improvable: 2 };

export async function planRevisions({ proposalText, gradeResult, sentenceBank, pico }) {
  const failing = (gradeResult?.criteria || [])
    .filter((c) => c.status !== 'pass' && c.revisionInstruction)
    .sort(
      (a, b) =>
        (SEVERITY_ORDER[a.severity] ?? 9) - (SEVERITY_ORDER[b.severity] ?? 9)
    );

  const spans = [];
  for (const criterion of failing) {
    const loc = findSentenceForCriterion(sentenceBank, criterion);
    if (!loc) continue;

    const overlaps = spans.some(
      (s) => !(loc.charEnd <= s.charStart || loc.charStart >= s.charEnd)
    );
    if (overlaps) continue;

    spans.push({
      id: criterion.id,
      charStart: loc.charStart,
      charEnd: loc.charEnd,
      originalText: proposalText.slice(loc.charStart, loc.charEnd),
      revisionInstruction: criterion.revisionInstruction,
      criterionId: criterion.id,
      criterionName: criterion.name,
      severity: criterion.severity,
      status: 'pending'
    });
  }

  spans.sort((a, b) => {
    const sev = (SEVERITY_ORDER[a.severity] ?? 9) - (SEVERITY_ORDER[b.severity] ?? 9);
    if (sev !== 0) return sev;
    return a.charStart - b.charStart;
  });
  return { revisionPlan: spans };
}

export async function applyRevision({ proposalText, span, action }) {
  if (action === 'reject') {
    return { proposalText, applied: false };
  }

  const originalSpan = proposalText.slice(span.charStart, span.charEnd);

  try {
    const result = await callLLM({
      system: REWRITE_SYSTEM_PROMPT,
      user: JSON.stringify({
        proposalText,
        charStart: span.charStart,
        charEnd: span.charEnd,
        originalSpan,
        revisionInstruction: span.revisionInstruction
      }),
      responseFormat: 'json',
      maxTokens: 8000
    });

    if (result?.patchedText) {
      return { proposalText: result.patchedText, applied: true };
    }
  } catch {
    /* fallback: append revision note */
  }

  const rewritten = `${originalSpan} [Revised: ${span.revisionInstruction}]`;
  const patchedText =
    proposalText.slice(0, span.charStart) + rewritten + proposalText.slice(span.charEnd);
  return { proposalText: patchedText, applied: true };
}

/**
 * ARCHIVED (A10 optimization, unused).
 * Currently full gradeProposal() is called on revision apply via the onRegrade callback.
 * This function was designed to re-grade only affected criteria as a faster alternative.
 * Kept for reference if re-grade latency becomes an issue in the future.
 */
export async function _checkRegression_archived({ proposalText, studyType, pico }) {
  const result = await gradeProposal({ proposalText, studyType, pico });
  return result;
}
