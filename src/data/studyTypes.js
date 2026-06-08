function buildTemplate({
  trinetxFunction,
  cohortCount = 2,
  psmRequired = true,
  defaultStatistic,
  indexEventRequired = true,
  activeComparatorRequired = false,
  newUserDesignRequired = false,
  requiredArtifacts = ['cohort_diagram', 'table_1'],
  phase2Questions = [],
  analysisChecklist = []
}) {
  return {
    trinetxFunction,
    cohortCount,
    psmRequired,
    defaultStatistic,
    indexEventRequired,
    activeComparatorRequired,
    newUserDesignRequired,
    requiredArtifacts,
    phase2Questions,
    analysisChecklist,
    rubricCriteria: []
  };
}

const COMPARE_OUTCOMES_CHECKLIST = [
  { id: 'compare_outcomes', label: 'Compare Outcomes tool selected', tooltip: 'Use Compare Outcomes for comparative studies.' },
  { id: 'km', label: 'Kaplan-Meier enabled', tooltip: 'Enable KM curves for time-to-event outcomes.' },
  { id: 'cox', label: 'Cox Proportional Hazards enabled', tooltip: 'Enable Cox PH for hazard ratios.' },
  { id: 'psm', label: 'PSM variables loaded and verified', tooltip: 'Load confounders into PSM module.' },
  { id: 'outcomes', label: 'Outcomes starred and ready', tooltip: 'Star primary outcome in TriNetX.' }
];

const PICO_ALL_REQUIRED = {
  population: 'required',
  outcome: 'required',
  exposure: 'required',
  comparator: 'required'
};

const PICO_DS = {
  population: 'required',
  outcome: 'required',
  exposure: 'required',
  comparator: 'recommended'
};

const PICO_IC_OPTIONAL = {
  population: 'required',
  outcome: 'required',
  exposure: 'optional',
  comparator: 'optional'
};

export const STUDY_TYPES = [
  {
    id: 'tte',
    name: 'Target Trial Emulation',
    description: 'Emulate a randomized trial using observational EHR data with active comparator and new-user design.',
    trinetxFunction: 'Compare Outcomes',
    psmRequired: true,
    defaultStatistic: 'Cox HR + Kaplan-Meier',
    comingSoon: false,
    picoRequirements: PICO_ALL_REQUIRED,
    designTemplate: buildTemplate({
      trinetxFunction: 'Compare Outcomes',
      psmRequired: true,
      defaultStatistic: 'Cox HR + Kaplan-Meier',
      activeComparatorRequired: true,
      newUserDesignRequired: true,
      requiredArtifacts: ['cohort_diagram', 'table_1', 'km_curve'],
      phase2Questions: [
        'What is the index event (treatment initiation, diagnosis, procedure)?',
        'What drug or intervention defines Cohort A?',
        'What is the active comparator for Cohort B (not non-users)?',
        'What is the washout period to enforce a new-user design?',
        'What is the primary outcome (must be a hard EHR-coded endpoint)?',
        'What is the intended follow-up window after index?',
        'List 3–5 key confounders you plan to include in PSM.'
      ],
      analysisChecklist: COMPARE_OUTCOMES_CHECKLIST
    })
  },
  {
    id: 'ce',
    name: 'Comparative Effectiveness',
    description: 'Compare effectiveness of two treatments in routine clinical practice.',
    trinetxFunction: 'Compare Outcomes',
    psmRequired: true,
    defaultStatistic: 'Cox HR + Kaplan-Meier',
    comingSoon: false,
    picoRequirements: PICO_ALL_REQUIRED,
    designTemplate: buildTemplate({
      trinetxFunction: 'Compare Outcomes',
      psmRequired: true,
      defaultStatistic: 'Cox HR + Kaplan-Meier',
      activeComparatorRequired: true,
      newUserDesignRequired: true,
      requiredArtifacts: ['cohort_diagram', 'table_1', 'km_curve'],
      phase2Questions: [
        'What treatment defines the exposure cohort?',
        'What is the active comparator?',
        'What index date aligns treatment initiation?',
        'What primary outcome will you measure in TriNetX?',
        'Which confounders will you balance with PSM?'
      ],
      analysisChecklist: COMPARE_OUTCOMES_CHECKLIST
    })
  },
  {
    id: 'da',
    name: 'Disease Association / Risk Factor',
    description: 'Assess association between exposure and disease risk across cohorts.',
    trinetxFunction: 'Compare Cohort',
    psmRequired: true,
    defaultStatistic: 'Risk Ratio / HR',
    comingSoon: false,
    picoRequirements: PICO_IC_OPTIONAL,
    designTemplate: buildTemplate({
      trinetxFunction: 'Compare Cohort',
      psmRequired: true,
      defaultStatistic: 'Risk Ratio / HR',
      activeComparatorRequired: false,
      newUserDesignRequired: false,
      phase2Questions: [
        'What exposure defines the exposed cohort?',
        'What unexposed or reference cohort will you use?',
        'What is the index event for cohort entry?',
        'What outcome measures disease occurrence?',
        'Which confounders require adjustment?'
      ],
      analysisChecklist: [
        { id: 'compare_cohort', label: 'Compare Cohort tool selected', tooltip: 'Use Compare Cohort for association studies.' },
        { id: 'psm', label: 'PSM or stratification configured', tooltip: 'Balance exposed and unexposed groups.' },
        { id: 'outcomes', label: 'Outcome definitions verified', tooltip: 'Confirm outcome codes in TriNetX.' }
      ]
    })
  },
  {
    id: 'de',
    name: 'Descriptive / Epidemiological',
    description: 'Describe incidence, prevalence, or epidemiological patterns in a defined population.',
    trinetxFunction: 'Analyze Outcomes',
    psmRequired: false,
    defaultStatistic: 'Incidence, Prevalence',
    comingSoon: false,
    picoRequirements: PICO_IC_OPTIONAL,
    designTemplate: buildTemplate({
      trinetxFunction: 'Analyze Outcomes',
      cohortCount: 1,
      psmRequired: false,
      defaultStatistic: 'Incidence, Prevalence',
      activeComparatorRequired: false,
      newUserDesignRequired: false,
      requiredArtifacts: ['cohort_diagram', 'table_1'],
      phase2Questions: [
        'What population defines your cohort?',
        'What time window will you analyze?',
        'Will you report incidence, prevalence, or both?',
        'Which stratifiers (age, sex, race/ethnicity) are planned?'
      ],
      analysisChecklist: [
        { id: 'analyze_outcomes', label: 'Analyze Outcomes tool selected', tooltip: 'Use Analyze Outcomes for descriptive studies.' },
        { id: 'time_window', label: 'Observation window defined', tooltip: 'Set start and end dates for analysis.' },
        { id: 'stratifiers', label: 'Stratification variables selected', tooltip: 'Plan age, sex, and race/ethnicity breakdowns.' }
      ]
    })
  },
  {
    id: 'ds',
    name: 'Drug Safety / Pharmacovigilance',
    description: 'Monitor adverse events and safety signals for drug exposures.',
    trinetxFunction: 'Compare Outcomes',
    psmRequired: true,
    defaultStatistic: 'Risk Ratio',
    comingSoon: false,
    picoRequirements: PICO_DS,
    designTemplate: buildTemplate({
      trinetxFunction: 'Compare Outcomes',
      psmRequired: true,
      defaultStatistic: 'Risk Ratio',
      activeComparatorRequired: true,
      newUserDesignRequired: true,
      phase2Questions: [
        'Which drug or drug class is the exposure of interest?',
        'What comparator group will you use?',
        'What adverse event outcome codes define the safety endpoint?',
        'What look-back or follow-up window applies after exposure?',
        'Which confounders will you adjust for in PSM?'
      ],
      analysisChecklist: [
        { id: 'compare_outcomes', label: 'Compare Outcomes tool selected', tooltip: 'Compare exposed vs comparator for safety events.' },
        { id: 'psm', label: 'PSM variables loaded', tooltip: 'Balance groups on baseline confounders.' },
        { id: 'outcomes', label: 'Adverse event outcomes starred', tooltip: 'Star safety outcomes in TriNetX.' }
      ]
    })
  },
  {
    id: 'rd',
    name: 'Rare Disease Characterization',
    description: 'Characterize rare disease prevalence and clinical features.',
    trinetxFunction: 'Analyze Outcomes',
    psmRequired: false,
    defaultStatistic: 'Prevalence, SMD',
    comingSoon: false,
    picoRequirements: PICO_IC_OPTIONAL,
    designTemplate: buildTemplate({
      trinetxFunction: 'Analyze Outcomes',
      cohortCount: 1,
      psmRequired: false,
      defaultStatistic: 'Prevalence, SMD',
      activeComparatorRequired: false,
      newUserDesignRequired: false,
      phase2Questions: [
        'How will you define the rare disease phenotype in TriNetX?',
        'What reference population will you use for comparison?',
        'Which clinical features or comorbidities will you describe?',
        'What prevalence or incidence metrics will you report?'
      ],
      analysisChecklist: [
        { id: 'analyze_outcomes', label: 'Analyze Outcomes tool selected', tooltip: 'Characterize outcomes in the rare disease cohort.' },
        { id: 'phenotype', label: 'Phenotype algorithm validated', tooltip: 'Confirm case-finding codes.' },
        { id: 'prevalence', label: 'Prevalence or incidence planned', tooltip: 'Specify rate calculations.' }
      ]
    })
  }
];

export function getStudyType(id) {
  return STUDY_TYPES.find((type) => type.id === id) || null;
}
