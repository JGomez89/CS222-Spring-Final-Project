import { callLLM } from './llmClient.js';

const MODULE_CRITERIA = {
  target_trial_emulation: [
    { id: 'TTE-COMPARATOR', label: 'Active comparator' },
    { id: 'TTE-NEW-USER-IMPLIED', label: 'New-user design implied' },
    { id: 'TTE-SAME-INDICATION', label: 'Same clinical indication' },
    { id: 'TTE-OUTCOME-MEASURABLE', label: 'Outcome EHR-codeable' },
    { id: 'TTE-CAUSAL-LANGUAGE', label: 'Appropriate causal language' }
  ],
  comparative_effectiveness: [
    { id: 'CE-COMPARATOR-PLAUSIBLE', label: 'Plausible comparator' },
    { id: 'CE-EXPOSURE-NOT-REDUNDANT', label: 'Exposure not redundant' },
    { id: 'CE-OUTCOME-MEASURABLE', label: 'Outcome measurable' }
  ],
  disease_association: [
    { id: 'DA-EXPOSURE-NOT-TREATMENT', label: 'Exposure not treatment' },
    { id: 'DA-NO-CAUSAL-LANGUAGE', label: 'No causal language' },
    { id: 'DA-OUTCOME-MEASURABLE', label: 'Outcome measurable' }
  ],
  descriptive: [
    { id: 'DESC-NO-COMPARATOR-NEEDED', label: 'No comparator needed' },
    { id: 'DESC-NO-CAUSAL-LANGUAGE', label: 'No causal language' },
    { id: 'DESC-POPULATION-DEFINED', label: 'Population defined' }
  ],
  drug_safety: [
    { id: 'DS-INDEX-NEW-RX', label: 'New Rx index' },
    { id: 'DS-OUTCOME-ADVERSE', label: 'Adverse outcome' },
    { id: 'DS-COMPARATOR-SAME-INDICATION', label: 'Same indication comparator' }
  ],
  rare_disease: [
    { id: 'RD-POPULATION-DEFINED', label: 'Population defined' },
    { id: 'RD-OUTCOME-MEASURABLE', label: 'Outcome measurable' },
    { id: 'RD-FEASIBILITY-WARNING', label: 'Feasibility warning' }
  ]
};

const NON_USER = /non[- ]?user|untreated|no treatment|without treatment|general population|placebo/i;
const PRO_OUTCOME = /quality of life|patient satisfaction|questionnaire|PRO\b/i;
const CAUSAL_STRONG = /\b(proves|demonstrates causality|causes)\b/i;

function evaluateLocally(pico, module) {
  const criteria = (MODULE_CRITERIA[module] || MODULE_CRITERIA.target_trial_emulation).map((c) => {
    let status = 'pass';
    let issue = null;
    let fix = null;
    const comp = String(pico.comparator || '');
    const pop = String(pico.population || '');
    const intv = String(pico.intervention || '');
    const out = String(pico.outcome || '');

    if (c.id === 'TTE-COMPARATOR' && NON_USER.test(comp)) {
      status = 'fail';
      issue = 'Comparator uses non-user or untreated reference.';
      fix = 'Name a specific active drug in the same indication.';
    }
    if (c.id === 'TTE-NEW-USER-IMPLIED' && !/new initiator|incident|washout|new user/i.test(`${pop} ${intv} ${pico.washoutPeriod || ''}`)) {
      status = 'warn';
      issue = 'New-user / incident design not clearly implied.';
      fix = 'Add washout or new-initiator restriction in cohort definition.';
    }
    if (c.id === 'TTE-OUTCOME-MEASURABLE' && PRO_OUTCOME.test(out)) {
      status = 'fail';
      issue = 'Outcome may not be EHR-codeable.';
      fix = 'Choose a diagnosis, procedure, or lab-based outcome.';
    }
    if (c.id === 'TTE-CAUSAL-LANGUAGE' && CAUSAL_STRONG.test(`${pop} ${intv} ${out}`)) {
      status = 'warn';
      issue = 'Strong causal language detected.';
      fix = 'Use associational language (estimate, suggest, associate).';
    }
    if (c.id === 'DESC-POPULATION-DEFINED' && !pop.trim()) {
      status = 'fail';
      issue = 'Population not defined.';
      fix = 'Specify the target population.';
    }
    if (c.id === 'RD-FEASIBILITY-WARNING') {
      status = 'warn';
      issue = 'Rare disease studies often have small cohorts.';
      fix = 'Verify patient counts in TriNetX before advancing.';
    }

    return { ...c, status, issue, fix };
  });

  const status = criteria.some((c) => c.status === 'fail')
    ? 'fail'
    : criteria.some((c) => c.status === 'warn')
      ? 'warn'
      : 'pass';

  return { status, isHardBlock: true, module, criteria, runAt: Date.now() };
}

const SYSTEM = `You are a methodological reviewer for observational clinical research proposals.
Evaluate coherency of PICO components against the selected study design.
Return ONLY valid JSON matching: { "status": "pass"|"warn"|"fail", "criteria": [{ "id", "status", "issue", "fix" }] }`;

export async function runCoherencyCheck({ pico, studyType }) {
  const module = studyType || 'target_trial_emulation';
  const criteriaIds = (MODULE_CRITERIA[module] || MODULE_CRITERIA.target_trial_emulation).map((c) => c.id);

  let parsed = null;
  try {
    parsed = await callLLM({
      system: SYSTEM,
      user: JSON.stringify({ studyType: module, ...pico, criteriaIds }),
      responseFormat: 'json'
    });
  } catch {
    parsed = null;
  }

  if (parsed?.criteria?.length) {
    const labels = Object.fromEntries(
      (MODULE_CRITERIA[module] || []).map((c) => [c.id, c.label])
    );
    const criteria = parsed.criteria.map((c) => ({
      id: c.id,
      label: labels[c.id] || c.id,
      status: c.status || 'warn',
      issue: c.issue || null,
      fix: c.fix || null
    }));
    const status = parsed.status || (criteria.some((c) => c.status === 'fail') ? 'fail' : 'pass');
    return { status, isHardBlock: true, module, criteria, runAt: Date.now() };
  }

  return evaluateLocally(pico, module);
}

export { MODULE_CRITERIA };
