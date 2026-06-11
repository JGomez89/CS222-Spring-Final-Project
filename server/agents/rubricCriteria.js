export const UNIVERSAL_CRITERIA = [
  {
    id: 'A1',
    name: 'Single focused question',
    category: 'A',
    module: 'universal',
    autoFail: false,
    deterministic: false,
    passCondition: 'One clearly identifiable clinical question. Secondary outcomes acceptable if designated secondary.',
    failCondition: 'Two or more co-primary questions, multiple populations, or multiple co-equal outcomes.',
    coreSCLabels: ['Goal', 'Hypothesis'],
    minEvidence: 1,
    maxEvidence: 2
  },
  {
    id: 'A2',
    name: 'PICO completeness',
    category: 'A',
    module: 'universal',
    autoFail: false,
    deterministic: false,
    passCondition: 'All four PICO elements identifiable. Comparator must be non-trivial.',
    failCondition: 'One or more PICO elements absent or undefined.',
    coreSCLabels: ['Goal', 'Hypothesis', 'Background'],
    minEvidence: 1,
    maxEvidence: 3
  },
  {
    id: 'A3',
    name: 'Answerable with observational EHR data',
    category: 'A',
    module: 'universal',
    autoFail: false,
    deterministic: false,
    passCondition: 'Question asks about association, CE, or descriptive pattern in existing EHR records.',
    failCondition: 'Requires prospective data, patient-reported outcomes, randomization, or experimental assignment.',
    coreSCLabels: ['Goal', 'Method'],
    minEvidence: 1,
    maxEvidence: 2
  },
  {
    id: 'A4',
    name: 'Novelty statement present and specific',
    category: 'A',
    module: 'universal',
    autoFail: false,
    deterministic: false,
    passCondition: 'At least two sentences: one summarizing existing evidence, one naming the specific gap by P+I+C+O.',
    failCondition: 'No gap statement, or gap is generic without referencing prior evidence.',
    coreSCLabels: ['Background', 'Motivation'],
    minEvidence: 1,
    maxEvidence: 3
  },
  {
    id: 'B1',
    name: 'Clinical burden established',
    category: 'B',
    module: 'universal',
    autoFail: false,
    deterministic: false,
    passCondition: 'At least one concrete measure of disease burden cited before presenting prior literature.',
    failCondition: 'Background launches directly into prior studies without establishing why the disease matters.',
    coreSCLabels: ['Background', 'Motivation'],
    minEvidence: 1,
    maxEvidence: 2
  },
  {
    id: 'B2',
    name: 'Prior literature cited',
    category: 'B',
    module: 'universal',
    autoFail: false,
    deterministic: false,
    passCondition: 'At least one published study cited or referenced by name or journal.',
    failCondition: 'No published study cited anywhere. Reference list of zero items.',
    coreSCLabels: ['Background'],
    minEvidence: 1,
    maxEvidence: 2
  },
  {
    id: 'B3',
    name: 'Gap specific and justified',
    category: 'B',
    module: 'universal',
    autoFail: false,
    deterministic: false,
    passCondition: 'Gap names a specific P+I+C+O combination absent from prior work.',
    failCondition: 'Gap vague: "understudied" or "not fully understood" without naming what is missing.',
    coreSCLabels: ['Background', 'Motivation'],
    minEvidence: 1,
    maxEvidence: 2
  },
  {
    id: 'C1',
    name: 'Study design explicitly labeled',
    category: 'C',
    module: 'universal',
    autoFail: false,
    deterministic: false,
    passCondition: 'Recognized epidemiological term used in methods section.',
    failCondition: 'Design described informally without naming the study type, or label only in title.',
    coreSCLabels: ['Method'],
    minEvidence: 1,
    maxEvidence: 1
  },
  {
    id: 'C2',
    name: 'Cohort defined in plain language',
    category: 'C',
    module: 'universal',
    autoFail: false,
    deterministic: false,
    passCondition: 'Clinical characteristics in natural language. Minimum: two inclusions + one exclusion.',
    failCondition: 'Criteria expressed as code lists, absent, or too vague to build a TriNetX query.',
    coreSCLabels: ['Method'],
    minEvidence: 2,
    maxEvidence: 4
  },
  {
    id: 'C3',
    name: 'Primary outcome specified',
    category: 'C',
    module: 'universal',
    autoFail: false,
    deterministic: false,
    passCondition: 'One outcome named as primary, observable in EHR. Secondary outcomes designated secondary.',
    failCondition: 'No outcome named, multiple co-primary, or outcome not observable in EHR.',
    coreSCLabels: ['Goal', 'Method'],
    minEvidence: 1,
    maxEvidence: 2
  },
  {
    id: 'C4',
    name: 'Feasibility acknowledged',
    category: 'C',
    module: 'universal',
    autoFail: false,
    deterministic: false,
    passCondition: 'Approximate patient N from TriNetX, reference to similar cohort, or explicit feasibility statement.',
    failCondition: 'No mention of cohort size or feasibility.',
    coreSCLabels: ['Method', 'Background'],
    minEvidence: 1,
    maxEvidence: 2
  },
  {
    id: 'C5',
    name: 'Timeline present',
    category: 'C',
    module: 'universal',
    autoFail: false,
    deterministic: false,
    passCondition: 'Any timeline format acceptable: milestone list, completion sentence, or dated schedule.',
    failCondition: 'No timeline or completion target mentioned anywhere.',
    coreSCLabels: ['Method'],
    minEvidence: 1,
    maxEvidence: 1
  },
  {
    id: 'D1',
    name: 'IRB status stated',
    category: 'D',
    module: 'universal',
    autoFail: true,
    deterministic: false,
    passCondition: 'States one of: IRB exempt, IRB approved (with status/number), or IRB submission planned.',
    failCondition: 'IRB not mentioned anywhere. Hard fail regardless of all other scores.',
    coreSCLabels: ['Method', 'Background'],
    minEvidence: 1,
    maxEvidence: 1
  },
  {
    id: 'D2',
    name: 'At least one limitation acknowledged',
    category: 'D',
    module: 'universal',
    autoFail: false,
    deterministic: false,
    passCondition: 'At least one specific limitation named: EHR capture bias, residual confounding, network variability, etc.',
    failCondition: 'Limitations section absent, or only generic disclaimer without naming any specific limitation.',
    coreSCLabels: ['Conclusion', 'Observation'],
    minEvidence: 1,
    maxEvidence: 2
  },
  {
    id: 'E1',
    name: 'Length within acceptable range',
    category: 'E',
    module: 'universal',
    autoFail: false,
    deterministic: true,
    passCondition: '1.5 to 4 pages total. Slight excess acceptable if excess is references or timeline appendix.',
    failCondition: 'Fewer than 1.5 pages or more than 4 pages of non-reference content.',
    coreSCLabels: [],
    minEvidence: 0,
    maxEvidence: 0
  },
  {
    id: 'E2',
    name: 'Methods ≤ 50% of total word count',
    category: 'E',
    module: 'universal',
    autoFail: false,
    deterministic: true,
    passCondition: 'Background + significance + aims together contain at least half of non-reference word count.',
    failCondition: 'Methods exceed 60% of total word count.',
    coreSCLabels: [],
    minEvidence: 0,
    maxEvidence: 0
  }
];

export const TTE_CRITERIA = [
  {
    id: 'TTE1',
    name: 'Target trial explicitly described',
    category: 'TTE',
    module: 'tte',
    autoFail: false,
    deterministic: false,
    passCondition: 'States it emulates a target trial AND describes hypothetical trial population, treatment assignment, and primary outcome.',
    failCondition: 'Labeled TTE but no hypothetical trial described. Proceeds directly to query logic.',
    coreSCLabels: ['Goal', 'Method'],
    minEvidence: 1,
    maxEvidence: 2
  },
  {
    id: 'TTE2',
    name: 'Active comparator — not non-users',
    category: 'TTE',
    module: 'tte',
    autoFail: true,
    deterministic: false,
    passCondition: 'Comparator receives a different active therapy for the same condition. Both groups are new initiators.',
    failCondition: 'Non-users, untreated patients, or general population used as comparator. Requires complete redesign.',
    coreSCLabels: ['Method'],
    minEvidence: 1,
    maxEvidence: 2
  },
  {
    id: 'TTE3',
    name: 'New user (incident user) design',
    category: 'TTE',
    module: 'tte',
    autoFail: false,
    deterministic: false,
    passCondition: 'Lookback window defined (6 months–2 years). Prevalent users explicitly excluded. New initiators only.',
    failCondition: 'No restriction to new users, or prevalent users included without acknowledgment.',
    coreSCLabels: ['Method'],
    minEvidence: 1,
    maxEvidence: 2
  },
  {
    id: 'TTE4',
    name: 'Index date (time-zero) explicitly defined',
    category: 'TTE',
    module: 'tte',
    autoFail: true,
    deterministic: false,
    passCondition: 'Specific event defines time-zero for cohort entry, applied symmetrically to both arms.',
    failCondition: 'Index date undefined, vague, or different between groups without justification.',
    coreSCLabels: ['Method'],
    minEvidence: 1,
    maxEvidence: 2
  },
  {
    id: 'TTE5',
    name: 'Washout period with duration specified',
    category: 'TTE',
    module: 'tte',
    autoFail: false,
    deterministic: false,
    passCondition: 'Concrete lookback window stated with duration in months or years.',
    failCondition: 'No washout period, or washout stated without duration.',
    coreSCLabels: ['Method'],
    minEvidence: 1,
    maxEvidence: 1
  },
  {
    id: 'TTE6',
    name: 'Eligibility criteria applied symmetrically',
    category: 'TTE',
    module: 'tte',
    autoFail: false,
    deterministic: false,
    passCondition: 'Same inclusion and exclusion criteria govern both groups equally.',
    failCondition: 'Criteria stated for only one group, or different criteria apply without explanation.',
    coreSCLabels: ['Method'],
    minEvidence: 1,
    maxEvidence: 2
  },
  {
    id: 'TTE7',
    name: 'Follow-up period fully defined',
    category: 'TTE',
    module: 'tte',
    autoFail: false,
    deterministic: false,
    passCondition: 'Start point, maximum duration, and at least one censoring condition all present.',
    failCondition: '"Followed until outcome" without maximum duration or censoring conditions.',
    coreSCLabels: ['Method'],
    minEvidence: 1,
    maxEvidence: 2
  },
  {
    id: 'TTE8',
    name: 'Analytic approach named — ITT or per-protocol',
    category: 'TTE',
    module: 'tte',
    autoFail: false,
    deterministic: false,
    passCondition: 'Explicitly names ITT, per-protocol, or both. Naming the approach is sufficient at proposal stage.',
    failCondition: 'Describes PSM or Cox regression without specifying how treatment switching is handled.',
    coreSCLabels: ['Method'],
    minEvidence: 1,
    maxEvidence: 1
  },
  {
    id: 'TTE9',
    name: 'Confounding by indication explicitly addressed',
    category: 'TTE',
    module: 'tte',
    autoFail: false,
    deterministic: false,
    passCondition: 'Identifies confounding by indication by name or description AND names a remediation method (PSM, IPTW, or multivariable regression).',
    failCondition: '"We will control for confounders with PSM" without acknowledging treatment selection as the confounding mechanism.',
    coreSCLabels: ['Method', 'Motivation'],
    minEvidence: 1,
    maxEvidence: 2
  },
  {
    id: 'TTE10',
    name: 'Confounder adjustment method and variables described',
    category: 'TTE',
    module: 'tte',
    autoFail: false,
    deterministic: false,
    passCondition: 'Method named (PSM, IPTW, or multivariable regression) AND variable categories described.',
    failCondition: '"PSM will be used" with no description of what will be matched on.',
    coreSCLabels: ['Method'],
    minEvidence: 1,
    maxEvidence: 2
  }
];

export const UNIVERSAL_PASS_THRESHOLD = 14;
export const TTE_PASS_THRESHOLD = 8;
export const METHODS_WORD_FRACTION_FAIL = 0.60;
export const METHODS_WORD_FRACTION_WARN = 0.50;
export const MIN_WORD_COUNT = 375;
export const MAX_WORD_COUNT = 1000;

export function getCriteriaForStudyType(studyType) {
  const base = [...UNIVERSAL_CRITERIA];
  if (studyType === 'tte') return [...base, ...TTE_CRITERIA];
  return base;
}

export function getAutoFailIds(studyType) {
  return getCriteriaForStudyType(studyType)
    .filter((c) => c.autoFail)
    .map((c) => c.id);
}
