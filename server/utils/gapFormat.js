export function formatGapForPrompt(gap = {}) {
  const parts = [];
  if (gap.clinicalImportance?.length) {
    parts.push(`Clinical importance: ${gap.clinicalImportance.map((b) => b.text).join('; ')}`);
  }
  if (gap.priorKnowledge?.length) {
    parts.push(`Prior knowledge: ${gap.priorKnowledge.map((b) => b.text).join('; ')}`);
  }
  if (gap.remainingGap?.length) {
    parts.push(`Remaining gap: ${gap.remainingGap.map((b) => b.text).join('; ')}`);
  }
  return parts.join('\n') || 'No gap generated yet.';
}

export function formatGapForPayload(gap = {}) {
  return {
    clinicalImportance: (gap.clinicalImportance || []).map((b) => b.text).join('; '),
    priorKnowledge: (gap.priorKnowledge || []).map((b) => b.text).join('; '),
    remainingGap: (gap.remainingGap || []).map((b) => b.text).join('; ')
  };
}
