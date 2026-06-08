export function buildTriNetXQueryGuidance(pico) {
  const parts = [];
  if (pico?.population) parts.push(`[${pico.population}]`);
  const intervention = pico?.intervention || pico?.exposure;
  if (intervention) parts.push(`AND [${intervention}]`);
  if (!parts.length) return 'Run a broad cohort query in TriNetX using your PICO terms.';
  return `Run: MUST HAVE ${parts.join(' ')} in TriNetX`;
}

export function computeNSufficiencyVerdict(n) {
  const num = Number(n);
  if (!Number.isFinite(num) || num <= 0) return undefined;
  if (num > 1000) return 'sufficient';
  if (num >= 200) return 'borderline';
  return 'insufficient';
}
