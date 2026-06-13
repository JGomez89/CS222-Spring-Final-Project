/**
 * Proposal pipeline — runtime types and constants.
 * SOURCE OF TRUTH: this file supersedes types.ts (IDE-only design doc).
 */

// ---------------------------------------------------------------------------
// PASS MODELS
// ---------------------------------------------------------------------------

export const PASS_MODELS = {
  0: 'deepseek-v4-flash',  // Distill: fast, large context
  1: 'deepseek-v4-flash',  // Argument (CAG)
  2: 'deepseek-v4-flash',  // Spine
  3: 'deepseek-v4-pro',   // Write: best prose
  4: 'deepseek-v4-flash',  // Verify
  5: 'deepseek-v4-flash'   // Refine
};

export const PASS_NAMES = ['Distill', 'Argument', 'Spine', 'Write', 'Verify', 'Refine'];

// ---------------------------------------------------------------------------
// SECTION TEMPLATE (ordered)
// ---------------------------------------------------------------------------

export const SECTION_ORDER = [
  'Significance & Motivation',
  'Novelty Statement',
  'Research Question & Hypothesis',
  'Methods — Study Design',
  'Methods — Cohort Definition',
  'Methods — Comparator & Index Event',
  'Methods — Outcomes & Statistics',
  'Measurability & Limitations',
  'Broader Impacts',
  'Human Subjects',
  'Timeline & Planned Artifacts',
  'References'
];

// ---------------------------------------------------------------------------
// DESIGN SPEC DEFAULTS
// ---------------------------------------------------------------------------

export function makeDefaultDesignSpec() {
  return {
    indexEvent: '',
    comparator: {
      type: 'active-user',  // 'active-user' | 'non-user' | 'general-pop'
      definition: ''        // plain-language description of the comparator group
    },
    washoutMonths: 6,
    newUser: {
      lookbackMonths: 12,
      prevalentExcluded: true
    },
    followUp: {
      startsAt: 'index date',
      maxDurationMonths: 24,
      censoring: ['treatment discontinuation', 'death', 'end of data']
    },
    analyticApproach: 'ITT',  // 'ITT' | 'per-protocol' | 'both'
    cohortCriteria: {
      inclusion: [],
      exclusion: []
    },
    confounders: [],
    adjustmentMethod: 'PSM',  // 'PSM' | 'IPTW' | 'regression'
    irbDetermination: 'DNHSR #30442',
    feasibilityN: null  // always null — no fabricated estimates
  };
}

// ---------------------------------------------------------------------------
// AUTO-FAIL CRITERIA (C18, C20) and AMBER FLAGS (C13)
// ---------------------------------------------------------------------------

export const AUTOFAIL_CRITERIA = {
  C18: {
    id: 'C18',
    label: 'Non-user comparator',
    severity: 'blocker',
    check: (spec) => spec?.comparator?.type === 'non-user',
    message: 'Non-user comparator violates active-comparator design requirement.',
    routeTo: 'Fix comparator in Phase 2 TriNetX tools'
  },
  C20: {
    id: 'C20',
    label: 'Missing index event',
    severity: 'blocker',
    check: (spec) => !String(spec?.indexEvent || '').trim(),
    message: 'Index event (time zero) must be defined.',
    routeTo: 'Define index event before generating'
  },
  C13: {
    id: 'C13',
    label: 'IRB determination missing',
    severity: 'amber',
    check: (spec) => !String(spec?.irbDetermination || '').trim(),
    message: 'IRB determination missing — DNHSR #30442 text will be injected.',
    routeTo: null
  }
};
