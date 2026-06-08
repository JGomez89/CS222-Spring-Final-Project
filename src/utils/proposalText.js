import { formatGapStatement } from './gapStatement.js';

const SECTION_ORDER = [
  'significance', 'novelty', 'researchQuestion', 'studyDesign', 'cohortDefinition',
  'comparatorIndex', 'psm', 'outcomesStats', 'measurabilityLimitations', 'broaderImpact',
  'humanSubjects', 'timeline', 'references'
];

export function buildProposalSections(state) {
  const pico = state.pico || {};
  const base = {
    significance: { title: 'Significance & Motivation', content: state.draft?.sections?.significance?.content || '' },
    novelty: { title: 'Novelty Statement', content: formatGapStatement(state.gap) },
    researchQuestion: {
      title: 'Research Question & Hypothesis',
      content: `Among ${pico.population}, does ${pico.exposure} vs ${pico.comparator} affect ${pico.outcome} over ${pico.timeframe}?`
    },
    studyDesign: { title: 'Methods — Study Design', content: state.draft?.sections?.methods?.content?.split('\n')[0] || '' },
    cohortDefinition: {
      title: 'Methods — Cohort Definition',
      content: `Cohort A: ${state.cohortA?.description}. Cohort B: ${state.cohortB?.description}.`
    },
    comparatorIndex: {
      title: 'Methods — Comparator & Index Event',
      content: `Index: ${state.indexEvent?.description}. Time zero: ${state.indexEvent?.timeZero}.`
    },
    psm: {
      title: 'Methods — PSM',
      content: (state.confounders || []).filter((c) => c.type === 'confounder').map((c) => c.variable).join(', ')
    },
    outcomesStats: {
      title: 'Methods — Outcomes & Statistics',
      content: `Primary outcome: ${pico.outcome}. ${state.designTemplate?.defaultStatistic || ''}`
    },
    measurabilityLimitations: {
      title: 'Measurability & Limitations',
      content: (state.limitations || []).join('\n')
    },
    broaderImpact: { title: 'Broader Impacts', content: state.draft?.sections?.broaderImpact?.content || '' },
    humanSubjects: {
      title: 'Human Subjects',
      content: 'De-identified data via TriNetX under UCR IRB determination DNHSR #30442 (non-human subjects research).'
    },
    timeline: {
      title: 'Timeline & Planned Artifacts',
      content: 'Months 1-2: cohort validation. Months 3-4: analysis. Month 5: manuscript artifacts.'
    },
    references: { title: 'References', content: 'Palchuk MB et al. JAMIA Open 2023.' }
  };
  return { ...base, ...state.draft?.sections };
}

export function assembleProposalText(state) {
  const sections = buildProposalSections(state);
  return SECTION_ORDER.filter((key) => sections[key])
    .map((key) => `## ${sections[key].title}\n\n${sections[key].content || ''}`)
    .join('\n\n');
}

export { SECTION_ORDER };
