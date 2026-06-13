export function countWords(text) {
  const body = String(text || '').split(/\s+/).filter(Boolean);
  return body.length;
}

export function extractMethodsFraction(proposalText, sections) {
  const refSection = sections?.find((s) => s.label === 'references');
  const refStart = refSection?.charStart ?? proposalText.length;
  const bodyText = proposalText.slice(0, refStart);
  const total = bodyText.split(/\s+/).filter(Boolean).length;
  // Aggregate all methods subsections (corescAgent normalizes all Methods — * headings to 'methods')
  const methodsSections = sections?.filter((s) => s.label === 'methods') ?? [];
  const methodsText = methodsSections
    .map((s) => proposalText.slice(s.charStart, s.charEnd))
    .join(' ');
  const methods = methodsText.split(/\s+/).filter(Boolean).length;
  return {
    total,
    methods,
    methodsFraction: total > 0 ? methods / total : 0
  };
}
