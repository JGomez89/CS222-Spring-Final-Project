export const RUBRIC_CRITERION_NAMES = {
  A1: 'Single focused question',
  A2: 'PICO completeness',
  A3: 'Answerable with observational EHR data',
  A4: 'Novelty statement present and specific',
  B1: 'Clinical burden established',
  B2: 'Prior literature cited',
  B3: 'Gap specific and justified',
  C1: 'Study design explicitly labeled',
  C2: 'Cohort defined in plain language',
  C3: 'Primary outcome specified',
  C4: 'Feasibility acknowledged',
  C5: 'Timeline present',
  D1: 'IRB status stated',
  D2: 'At least one limitation acknowledged',
  E1: 'Length within acceptable range',
  E2: 'Methods ≤ 50% of total word count',
  TTE1: 'Target trial explicitly described',
  TTE2: 'Active comparator — not non-users',
  TTE3: 'New user (incident user) design',
  TTE4: 'Index date (time-zero) explicitly defined',
  TTE5: 'Washout period with duration specified',
  TTE6: 'Eligibility criteria applied symmetrically',
  TTE7: 'Follow-up period fully defined',
  TTE8: 'Analytic approach named — ITT or per-protocol',
  TTE9: 'Confounding by indication explicitly addressed',
  TTE10: 'Confounder adjustment method and variables described'
};

export function getRubricCriterionName(id) {
  return RUBRIC_CRITERION_NAMES[id] ?? id;
}
