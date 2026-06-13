/** Human-readable labels for PubMed query strategies. */
export const QUERY_LABELS = {
  mesh_intervention_outcome: 'MeSH + keywords: intervention × comparator × outcome',
  intervention_outcome_rwe: 'RWE filter: intervention × outcome',
  recent_direct: 'Recent papers (2022+): intervention × outcome',
  recent_rwe: 'Recent RWE (2022+): intervention × outcome',
  design_match: 'Study design: methods × intervention × population',
  population_burden: 'Population burden: systematic reviews / meta-analyses',
  trinetx_specific: 'TriNetX-specific search',
  comparator_outcome: 'Comparator × outcome in RWE studies',
  keyword_enriched: 'Keyword-enriched: clinical × methodological terms',
  direct_comparison: 'Direct comparison: intervention × comparator × outcome',
  intervention_outcome_broad: 'Broad search: intervention × outcome'
};

/**
 * @param {(entry: { message: string, source: 'pubmed' | 'novelty', kind?: string }) => void} [onActivity]
 */
export function createActivityEmitter(onActivity) {
  if (typeof onActivity !== 'function') {
    return () => {};
  }
  return (message, { source = 'novelty', kind } = {}) => {
    onActivity({ message, source, kind, at: new Date().toISOString() });
  };
}

export function describeQueryLabel(label) {
  return QUERY_LABELS[label] || label.replace(/_/g, ' ');
}

export function formatQueryResultMessage(query, pmidCount, { error = null } = {}) {
  const name = describeQueryLabel(query.label || 'unknown');
  if (error) {
    return `${name} — failed (${error})`;
  }
  const atCap = pmidCount >= (query.retmax ?? 50);
  const capNote = atCap ? ' (at cap)' : '';
  return `${name} — ${pmidCount} hit${pmidCount === 1 ? '' : 's'}${capNote}`;
}
