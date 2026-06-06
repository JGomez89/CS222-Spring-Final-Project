export const UNIVERSAL_CRITERIA = [
  'Research question is specific and falsifiable',
  'Clinical significance and patient population explained',
  'At least one prior study cited with gap identified',
  'TriNetX network described (150M+ EHRs, 70 HCOs)',
  'ICD-10 / RxNorm codes specified for exposure and outcome',
  'Index event clearly defined',
  'Inclusion and exclusion criteria stated',
  'Primary outcome is a hard EHR-coded endpoint',
  'DNHSR #30442 human subjects addressed',
  'Palchuk et al. 2023 citation present'
];

export const STUDY_TYPE_CRITERIA = {
  tte: [
    'Active comparator used (not non-users)',
    'New-user design specified (washout period defined)',
    'PSM covariates listed with minimum 4',
    'Time-zero alignment explicitly described',
    'Primary outcome measured from index event (no immortal time)',
    'Kaplan-Meier and Cox HR specified as statistics',
    'Confounding by indication acknowledged',
    'At least one sensitivity analysis described'
  ],
  ce: [
    'Active comparator used',
    'New-user design specified',
    'PSM covariates listed',
    'Time-to-event statistics specified'
  ],
  de: [
    'Time window defined with start and end dates',
    'Stratification by age, sex, race/ethnicity specified',
    'Incidence or prevalence rates planned (not just counts)'
  ]
};

export function getRubricCriteria(studyType) {
  return [...UNIVERSAL_CRITERIA, ...(STUDY_TYPE_CRITERIA[studyType] || [])];
}
