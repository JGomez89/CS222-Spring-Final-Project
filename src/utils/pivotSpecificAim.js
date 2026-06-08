export function buildSpecificAim(spec = {}) {
  const population = String(spec.population || '').trim();
  const exposure = String(spec.exposure || '').trim();
  const comparator = String(spec.comparator || '').trim();
  const outcome = String(spec.outcome || '').trim();

  if (!population && !exposure && !outcome) {
    return 'Research question pending.';
  }

  const comparatorPhrase = comparator ? ` compared with ${comparator}` : '';
  const intervention = exposure || 'the index exposure';
  const outcomePhrase = outcome || 'the primary outcome';

  return `Among ${population || 'the target population'}, does ${intervention}${comparatorPhrase} affect ${outcomePhrase}?`;
}
