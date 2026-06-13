import { dedupeCrossBlocks } from './picoFieldBlocklist.js';
import { buildMeshBlock } from './meshMap.js';

const MAX_QUOTED_TERM_LEN = 48;

const SYNONYM_MAP = {
  'glp-1': ['GLP-1', 'glucagon-like peptide-1', 'GLP-1 receptor agonist', 'GLP-1 RA'],
  semaglutide: ['semaglutide', 'Ozempic', 'Wegovy', 'Rybelsus'],
  liraglutide: ['liraglutide', 'Victoza', 'Saxenda'],
  tirzepatide: ['tirzepatide', 'Mounjaro', 'Zepbound'],
  'dpp-4': ['DPP-4', 'DPP4', 'dipeptidyl peptidase-4', 'gliptin', 'DPP-4 inhibitor'],
  sitagliptin: ['sitagliptin', 'Januvia'],
  alogliptin: ['alogliptin', 'Nesina'],
  sglt2: ['SGLT2', 'SGLT-2', 'SGLT2 inhibitor', 'sodium-glucose cotransporter-2', 'empagliflozin', 'dapagliflozin', 'canagliflozin'],
  'sodium-glucose cotransporter': ['SGLT2', 'SGLT-2', 'sodium-glucose cotransporter-2', 'SGLT2 inhibitor'],
  'type 2 diabetes': ['type 2 diabetes', 'T2DM', 'type II diabetes', 'diabetes mellitus type 2'],
  diabetes: ['diabetes', 'diabetic', 'diabetes mellitus'],
  'bipolar disorder': ['bipolar disorder', 'bipolar', 'manic depressive', 'BD'],
  'bipolar depression': ['bipolar depression', 'bipolar disorder', 'bipolar'],
  bipolar: ['bipolar disorder', 'bipolar depression', 'bipolar'],
  esketamine: ['esketamine', 'Spravato', 'ketamine'],
  ketamine: ['ketamine', 'esketamine', 'Spravato'],
  'mood stabilizer': ['mood stabilizer', 'lithium', 'valproate', 'lamotrigine'],
  suicide: ['suicide', 'suicidal', 'suicide attempt', 'suicide-related events', 'suicidal behavior'],
  mace: ['MACE', 'major adverse cardiovascular event', 'cardiovascular event', 'cardiovascular outcome'],
  cardiovascular: ['cardiovascular', 'cardiac', 'cardiometabolic'],
  'heart failure': ['heart failure', 'heart failure hospitalization', 'hospitalization for heart failure', 'HF'],
  'cardiovascular death': ['cardiovascular death', 'cardiac death', 'CV death'],
  mortality: ['mortality', 'death', 'all-cause mortality'],
  hypertension: ['hypertension', 'high blood pressure'],
  obesity: ['obesity', 'overweight'],
  cancer: ['cancer', 'neoplasm', 'oncology'],
  depression: ['depression', 'major depressive disorder'],
  asthma: ['asthma'],
  copd: ['COPD', 'chronic obstructive pulmonary disease'],
  stroke: ['stroke', 'cerebrovascular accident'],
  'atrial fibrillation': ['atrial fibrillation', 'AF', 'AFib'],
  statin: ['statin', 'HMG-CoA reductase inhibitor'],
  metformin: ['metformin'],
  // Drug class → individual agent expansions for accurate comparator blocks
  sulfonylurea: ['sulfonylurea', 'glipizide', 'glimepiride', 'glyburide', 'glibenclamide'],
  fibrate: ['fibrate', 'fenofibrate', 'gemfibrozil', 'bezafibrate'],
  doac: ['DOAC', 'direct oral anticoagulant', 'apixaban', 'rivaroxaban', 'dabigatran', 'edoxaban'],
  'direct oral anticoagulant': ['DOAC', 'direct oral anticoagulant', 'apixaban', 'rivaroxaban', 'dabigatran', 'edoxaban'],
  warfarin: ['warfarin', 'coumarin anticoagulant'],
  insulin: ['insulin'],
  trinetx: ['TriNetX']
};

const PHRASE_PATTERNS = [
  { pattern: /sodium[- ]glucose\s+cotransporter[- ]?2(?:\s+inhibitor)?/gi, terms: ['SGLT2', 'SGLT2 inhibitor'] },
  { pattern: /heart\s+failure(?:\s+hospitalization)?/gi, terms: ['heart failure', 'heart failure hospitalization'] },
  { pattern: /cardiovascular\s+death/gi, terms: ['cardiovascular death', 'cardiac death'] },
  { pattern: /major\s+adverse\s+cardiovascular\s+events?/gi, terms: ['MACE', 'major adverse cardiovascular events'] },
  { pattern: /type\s+2\s+diabetes/gi, terms: ['type 2 diabetes', 'T2DM'] },
  { pattern: /glp[- ]?1(?:\s+receptor\s+agonist)?/gi, terms: ['GLP-1', 'GLP-1 receptor agonist'] },
  { pattern: /dpp[- ]?4(?:\s+inhibitor)?/gi, terms: ['DPP-4 inhibitor', 'DPP-4'] },
  { pattern: /sglt2(?:\s+inhibitor)?/gi, terms: ['SGLT2', 'SGLT2 inhibitor'] },
  { pattern: /esketamine|spravato/gi, terms: ['esketamine', 'Spravato', 'ketamine'] },
  { pattern: /bipolar\s+depression/gi, terms: ['bipolar depression', 'bipolar disorder'] },
  { pattern: /mood\s+stabilizer/gi, terms: ['mood stabilizer', 'lithium', 'valproate'] },
  { pattern: /suicide[- ]related(?:\s+events?)?/gi, terms: ['suicide', 'suicidal behavior', 'suicide-related events'] },
  { pattern: /suicidal?\b/gi, terms: ['suicide', 'suicidal behavior'] }
];

const DESIGN_TERMS_BY_STUDY_TYPE = {
  tte: [
    'target trial emulation',
    'trial emulation',
    'emulated trial',
    'propensity score matching',
    'active comparator new user'
  ],
  ce: [
    'comparative effectiveness',
    'real-world effectiveness',
    'observational study',
    'retrospective cohort'
  ],
  da: ['disease association', 'risk factor', 'cohort study', 'epidemiological study'],
  de: ['prevalence', 'incidence', 'descriptive epidemiology', 'cross-sectional'],
  ds: ['adverse drug reaction', 'pharmacovigilance', 'drug safety', 'adverse effects'],
  rd: ['rare disease', 'orphan disease', 'case series', 'small cohort']
};

const RWE_BLOCK =
  '("real-world"[TIAB] OR "real world evidence"[TIAB] OR ' +
  '"observational study"[PT] OR "cohort study"[TIAB] OR ' +
  '"retrospective cohort"[TIAB] OR TriNetX[TIAB])';

function escapePubMedTerm(term) {
  return String(term).replace(/"/g, '').trim();
}

function isSearchableTerm(term) {
  const t = escapePubMedTerm(term);
  if (t.length < 2 || t.length > MAX_QUOTED_TERM_LEN) return false;
  if (/^(a|an|the|no)\s/i.test(t)) return false;
  if (/inclusion criteria|study period|lookback|ehr enrollment|follow-up windows/i.test(t)) return false;
  if (/cumulative hazard|hazard of|initiation of|adjunctive\s+\w+\s+therapy/i.test(t)) return false;
  if (/^(adults?|patients?|with\s+)/i.test(t)) return false;
  if (/^adults?\s+with\b/i.test(t)) return false;
  return true;
}

function addSynonymHits(lower, expanded) {
  for (const [key, synonyms] of Object.entries(SYNONYM_MAP)) {
    if (lower.includes(key)) {
      synonyms.forEach((s) => expanded.add(s));
    }
  }
}

function addPatternHits(rawTerm, expanded) {
  for (const { pattern, terms } of PHRASE_PATTERNS) {
    if (pattern.test(rawTerm)) {
      terms.forEach((t) => expanded.add(t));
    }
    pattern.lastIndex = 0;
  }
}

function addAbbreviationHits(rawTerm, expanded) {
  const matches = rawTerm.match(/\(([A-Za-z][A-Za-z0-9-]{1,12})\)/g) || [];
  for (const match of matches) {
    const inner = match.slice(1, -1).trim();
    if (inner.length >= 2) expanded.add(inner);
    addSynonymHits(inner.toLowerCase(), expanded);
  }
}

function addSegmentHits(rawTerm, expanded) {
  const segments = rawTerm
    .split(/\s*(?:,|;|\/|\bor\b|\band\b)\s*/i)
    .map((s) => s.trim())
    .filter(Boolean);

  for (const segment of segments) {
    const cleaned = segment
      .replace(/^(?:adults?|patients?|initiation of|no|use of|restricted to)\s+/i, '')
      .replace(/^(?:\d+[- ]?(?:year|month|week|day)\s+)?cumulative\s+hazard\s+of\s+/i, '')
      .replace(/^(?:adjunctive\s+)?/i, '')
      .replace(/\s+therapy$/i, '')
      .replace(/\s+monotherapy$/i, '')
      .replace(/\s+during\s+the\s+study\s+period.*$/i, '')
      .replace(/\s+during\s+the\s+lookback.*$/i, '')
      .replace(/\s+with\s+at\s+least.*$/i, '')
      .trim();

    if (isSearchableTerm(cleaned)) {
      expanded.add(cleaned);
    }

    const words = cleaned.split(/\s+/).filter((w) => w.length > 2);
    if (words.length >= 2 && words.length <= 5) {
      const phrase = words.join(' ');
      if (isSearchableTerm(phrase)) expanded.add(phrase);
    }
  }
}

export function expandTerms(rawTerm) {
  if (!rawTerm) return [];
  const lower = rawTerm.toLowerCase().trim();
  const expanded = new Set();

  addSynonymHits(lower, expanded);
  addPatternHits(rawTerm, expanded);
  addAbbreviationHits(rawTerm, expanded);
  addSegmentHits(rawTerm, expanded);

  if (isSearchableTerm(rawTerm)) {
    expanded.add(escapePubMedTerm(rawTerm));
  }

  return Array.from(expanded)
    .map(escapePubMedTerm)
    .filter(isSearchableTerm)
    .slice(0, 8);
}

export function getDesignTerms(studyType) {
  return DESIGN_TERMS_BY_STUDY_TYPE[studyType] || ['cohort study', 'observational'];
}

export function buildORBlock(terms, field) {
  const usable = terms.filter(isSearchableTerm);
  if (!usable.length) return '';
  return '(' + usable.map((t) => `"${escapePubMedTerm(t)}"[${field}]`).join(' OR ') + ')';
}

function resolvePopulationTerms(population, therapeuticArea) {
  let populationTerms = expandTerms(population);

  const weakPopulation =
    !populationTerms.length ||
    populationTerms.every((t) => /inclusion criteria|ehr enrollment|study period/i.test(t));

  if (weakPopulation && therapeuticArea?.primary) {
    populationTerms = expandTerms(therapeuticArea.primary);
  }

  return populationTerms;
}

function mergeKeywordTerms(baseTerms, keywordList, limit = 3) {
  const merged = new Set(baseTerms);
  for (const kw of (keywordList || []).slice(0, limit)) {
    for (const term of expandTerms(kw)) {
      merged.add(term);
    }
  }
  return Array.from(merged);
}

function buildQueryList(
  pico,
  studyType,
  therapeuticArea,
  { includeComparator = true, keywords = null } = {}
) {
  const { population, exposure, comparator, outcome } = pico;
  const queries = [];
  const methodKw = keywords?.methodological || [];

  // Use field-targeted coverage arrays instead of flat clinicalKw to prevent bleed.
  // Fall back to the flat clinical list if coverage is not populated.
  const coverageI = keywords?.coverage?.intervention || [];
  const coverageC = keywords?.coverage?.comparator || [];
  const coverageO = keywords?.coverage?.outcome || [];
  const coverageP = keywords?.coverage?.population || [];

  let interventionTerms = mergeKeywordTerms(expandTerms(exposure), coverageI, 2);
  let comparatorTerms = comparator
    ? mergeKeywordTerms(expandTerms(comparator), coverageC, 2)
    : [];
  let outcomeTerms = mergeKeywordTerms(expandTerms(outcome), coverageO, 2);
  let populationTerms = mergeKeywordTerms(
    resolvePopulationTerms(population, therapeuticArea),
    coverageP,
    2
  );
  const designTerms = mergeKeywordTerms(getDesignTerms(studyType), methodKw, 4);

  // Cross-block dedup: remove outcome terms from I/C and drug terms from O
  const deduped = dedupeCrossBlocks({
    iTerms: interventionTerms,
    cTerms: comparatorTerms,
    oTerms: outcomeTerms,
    pTerms: populationTerms
  });
  interventionTerms = deduped.iTerms;
  comparatorTerms = deduped.cTerms;
  outcomeTerms = deduped.oTerms;
  populationTerms = deduped.pTerms;

  const iBlock = buildORBlock(interventionTerms, 'TIAB');
  const cBlock = comparatorTerms.length ? buildORBlock(comparatorTerms, 'TIAB') : null;
  const oBlock = buildORBlock(outcomeTerms, 'TIAB');
  const pBlock = buildORBlock(populationTerms, 'TIAB');
  const dBlock = buildORBlock(designTerms, 'TIAB');

  if (!iBlock || !oBlock) return [];

  // Build MeSH blocks for I and O to supplement TIAB matching (P3)
  const meshIBlock = buildMeshBlock(interventionTerms);
  const meshOBlock = buildMeshBlock(outcomeTerms);
  const meshCBlock = comparatorTerms.length ? buildMeshBlock(comparatorTerms) : '';

  // Compound TIAB+MeSH blocks: (MeSH OR TIAB) for broader recall
  const iBlockExpanded = meshIBlock ? `(${meshIBlock} OR ${iBlock})` : iBlock;
  const oBlockExpanded = meshOBlock ? `(${meshOBlock} OR ${oBlock})` : oBlock;
  const cBlockExpanded = cBlock
    ? meshCBlock
      ? `(${meshCBlock} OR ${cBlock})`
      : cBlock
    : null;

  // mesh_intervention_outcome replaces direct_comparison — uses MeSH+TIAB for highest recall
  if (includeComparator && cBlockExpanded) {
    queries.push({
      label: 'mesh_intervention_outcome',
      term: `(${iBlockExpanded}) AND (${cBlockExpanded}) AND (${oBlockExpanded})`,
      retmax: 50,
      sort: 'relevance'
    });
  }

  queries.push({
    label: 'intervention_outcome_rwe',
    term: `(${iBlockExpanded}) AND (${oBlockExpanded}) AND ${RWE_BLOCK}`,
    retmax: 50,
    sort: 'relevance'
  });

  // Date-filtered recency queries (P6) — surface 2022+ saturation evidence missed by relevance sort
  queries.push({
    label: 'recent_direct',
    term: `(${iBlockExpanded}) AND (${oBlockExpanded})`,
    retmax: 30,
    sort: 'date',
    mindate: '2022',
    datetype: 'pdat'
  });

  queries.push({
    label: 'recent_rwe',
    term: `(${iBlockExpanded}) AND (${oBlockExpanded}) AND ${RWE_BLOCK}`,
    retmax: 20,
    sort: 'date',
    mindate: '2022',
    datetype: 'pdat'
  });

  if (dBlock && pBlock) {
    queries.push({
      label: 'design_match',
      term: `(${dBlock}) AND (${iBlock}) AND (${pBlock})`,
      retmax: 30,
      sort: 'relevance'
    });
  }

  if (pBlock) {
    queries.push({
      label: 'population_burden',
      term: `(${pBlock}) AND (${oBlock}) AND ("systematic review"[PT] OR "meta-analysis"[PT])`,
      retmax: 20,
      sort: 'relevance'
    });
  }

  const pFirst = populationTerms.find(isSearchableTerm);
  queries.push({
    label: 'trinetx_specific',
    term: `TriNetX[TIAB] AND (${iBlock}${pFirst ? ` OR "${escapePubMedTerm(pFirst)}"[TIAB]` : ''}) AND (${oBlock})`,
    retmax: 20,
    sort: 'relevance'
  });

  if (includeComparator && cBlock) {
    queries.push({
      label: 'comparator_outcome',
      term: `(${cBlock}) AND (${oBlock}) AND ${RWE_BLOCK}`,
      retmax: 30,
      sort: 'relevance'
    });
  }

  // keyword_enriched: uses flat clinical list — cross-domain coverage query, bleed acceptable here
  const allClinicalKw = keywords?.clinical || [];
  if (allClinicalKw.length && methodKw.length) {
    const kwClinicalBlock = buildORBlock(
      mergeKeywordTerms([], allClinicalKw, 3),
      'TIAB'
    );
    const kwMethodBlock = buildORBlock(
      mergeKeywordTerms([], methodKw, 3),
      'TIAB'
    );
    if (kwClinicalBlock && kwMethodBlock) {
      queries.push({
        label: 'keyword_enriched',
        term: `(${kwClinicalBlock}) AND (${kwMethodBlock})`,
        retmax: 40,
        sort: 'relevance'
      });
    }
  }

  return queries
    .filter((q) => q.term.length > 5)
    .map((q) => ({ ...q, term: q.term.trim() }));
}

export function buildPubMedQueries(pico, studyType, therapeuticArea, keywords = null) {
  return buildQueryList(pico, studyType, therapeuticArea, {
    includeComparator: true,
    keywords
  });
}

export function buildBroaderQueries(pico, studyType, therapeuticArea, keywords = null) {
  return buildQueryList(pico, studyType, therapeuticArea, {
    includeComparator: false,
    keywords
  });
}
