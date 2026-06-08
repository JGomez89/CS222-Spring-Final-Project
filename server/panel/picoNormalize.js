const MODULE_TO_APP = {
  target_trial_emulation: 'tte',
  comparative_effectiveness: 'ce',
  disease_association: 'da',
  descriptive: 'de',
  drug_safety: 'ds',
  rare_disease: 'rd'
};

export function toAppStudyType(studyType) {
  if (MODULE_TO_APP[studyType]) return MODULE_TO_APP[studyType];
  return studyType;
}

export function isComparatorApplicable(studyType, comparator = '') {
  const appId = toAppStudyType(studyType);
  if (appId === 'da' || appId === 'de') return false;
  if (appId === 'rd') return Boolean(String(comparator || '').trim());
  return true;
}
