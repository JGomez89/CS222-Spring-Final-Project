export const STUDY_TYPES = [
  {
    id: 'tte',
    name: 'Target Trial Emulation',
    description: 'Emulate a randomized trial using observational EHR data with active comparator and new-user design.',
    trinetxFunction: 'Compare Outcomes',
    psmRequired: true,
    defaultStatistic: 'Cox HR + Kaplan-Meier',
    comingSoon: false,
    designTemplate: {
      trinetxFunction: 'Compare Outcomes',
      cohortCount: 2,
      psmRequired: true,
      defaultStatistic: 'Cox HR + Kaplan-Meier',
      indexEventRequired: true,
      activeComparatorRequired: true,
      newUserDesignRequired: true,
      requiredArtifacts: ['cohort_diagram', 'table_1', 'km_curve'],
      step3Questions: [
        { id: 'index_event', label: 'What is the index event (treatment initiation, diagnosis, procedure)?' },
        { id: 'cohort_a_drug', label: 'What drug or intervention defines Cohort A?' },
        { id: 'active_comparator', label: 'What is the active comparator for Cohort B (not non-users)?' },
        { id: 'washout', label: 'What is the washout period to enforce a new-user design?' },
        { id: 'primary_outcome', label: 'What is the primary outcome (must be a hard EHR-coded endpoint)?' },
        { id: 'followup', label: 'What is the intended follow-up window after index?' },
        { id: 'confounders', label: 'List 3-5 key confounders you plan to include in PSM.' }
      ],
      rubricCriteria: []
    }
  },
  {
    id: 'ce',
    name: 'Comparative Effectiveness',
    description: 'Compare effectiveness of two treatments in routine clinical practice.',
    trinetxFunction: 'Compare Outcomes',
    psmRequired: true,
    defaultStatistic: 'Cox HR + Kaplan-Meier',
    comingSoon: true,
    designTemplate: null
  },
  {
    id: 'da',
    name: 'Disease Association / Risk Factor',
    description: 'Assess association between exposure and disease risk across cohorts.',
    trinetxFunction: 'Compare Cohort',
    psmRequired: true,
    defaultStatistic: 'Risk Ratio / HR',
    comingSoon: true,
    designTemplate: null
  },
  {
    id: 'de',
    name: 'Descriptive / Epidemiological',
    description: 'Describe incidence, prevalence, or epidemiological patterns in a defined population.',
    trinetxFunction: 'Analyze Outcomes',
    psmRequired: false,
    defaultStatistic: 'Incidence, Prevalence',
    comingSoon: true,
    designTemplate: null
  },
  {
    id: 'ds',
    name: 'Drug Safety / Pharmacovigilance',
    description: 'Monitor adverse events and safety signals for drug exposures.',
    trinetxFunction: 'Compare Outcomes',
    psmRequired: true,
    defaultStatistic: 'Risk Ratio',
    comingSoon: true,
    designTemplate: null
  },
  {
    id: 'rd',
    name: 'Rare Disease Characterization',
    description: 'Characterize rare disease prevalence and clinical features.',
    trinetxFunction: 'Analyze Outcomes',
    psmRequired: false,
    defaultStatistic: 'Prevalence, SMD',
    comingSoon: true,
    designTemplate: null
  }
];

export const STEP_DEFINITIONS = [
  { id: 1, key: 'studyType', label: 'Study Type', description: 'Select study design template', optional: false },
  { id: 2, key: 'idea', label: 'Research Idea', description: 'Capture idea and extract PICO', optional: false },
  { id: 3, key: 'cohort', label: 'Cohort Builder', description: 'Template-specific clinical Q&A', optional: false },
  { id: 4, key: 'novelty', label: 'Novelty Check', description: 'Prior work retrieval and gap statement', optional: false },
  { id: 5, key: 'pivot', label: 'Pivot Explorer', description: 'Pin/pivot PICO axes to find gaps', optional: true },
  { id: 6, key: 'methods', label: 'Methods', description: 'Cohort definition, index event, outcomes', optional: false },
  { id: 7, key: 'measurability', label: 'Measurability', description: 'EHR capture quality audit', optional: false },
  { id: 8, key: 'draft', label: 'Draft', description: 'Assembled hybrid proposal', optional: false },
  { id: 9, key: 'rubric', label: 'Rubric', description: 'Binary rubric grader', optional: false }
];

export function getStudyType(id) {
  return STUDY_TYPES.find((type) => type.id === id) || null;
}
