export const THERAPEUTIC_AREAS = [
  'Anesthesiology',
  'Cardiovascular diseases',
  'Congenital disorders',
  'Critical care',
  'Dermatology',
  'Ear, nose, and throat (ENT)',
  'Gastrointestinal diseases',
  'Genomics',
  'Gynecology',
  'Hematology',
  'Hepatology',
  'Infectious diseases',
  'Maternal-fetal medicine',
  'Mental health',
  'Metabolic diseases',
  'Musculoskeletal diseases',
  'Neurology',
  'Neurodegeneration',
  'Nephrology',
  'Obstetrics',
  'Oncology',
  'Ophthalmology',
  'Pediatrics',
  'Psychiatry',
  'Public health',
  'Pulmonology',
  'Rheumatology',
  'Surgery',
  'Trauma & emergency care',
  'Urology',
  'Other'
];

const KEYWORD_HINTS = [
  ['Cardiovascular diseases', ['cardiovascular', 'heart', 'mace', 'myocardial', 'stroke', 'hypertension']],
  ['Metabolic diseases', ['diabetes', 'metabolic', 'obesity', 'glp-1', 'insulin', 'hba1c']],
  ['Oncology', ['cancer', 'oncology', 'tumor', 'chemotherapy', 'malignancy']],
  ['Pulmonology', ['asthma', 'copd', 'pulmonary', 'respiratory', 'lung']],
  ['Nephrology', ['kidney', 'renal', 'nephrology', 'ckd', 'dialysis']],
  ['Neurology', ['neurology', 'seizure', 'epilepsy', 'migraine']],
  ['Neurodegeneration', ['alzheimer', 'parkinson', 'dementia', 'neurodegener']],
  ['Infectious diseases', ['infection', 'hiv', 'sepsis', 'antibiotic', 'covid']],
  ['Rheumatology', ['rheumat', 'arthritis', 'lupus', 'gout']],
  ['Psychiatry', ['psychiatr', 'depression', 'schizophrenia', 'bipolar']],
  ['Mental health', ['mental health', 'anxiety', 'suicid']],
  ['Hepatology', ['liver', 'hepat', 'cirrhosis', 'nash']],
  ['Gastrointestinal diseases', ['gi ', 'gastro', 'ibd', 'crohn', 'colitis', 'helicobacter']],
  ['Hematology', ['hematol', 'anemia', 'leukemia', 'sickle']],
  ['Pediatrics', ['pediatric', 'children', 'infant', 'neonatal']],
  ['Obstetrics', ['obstetric', 'pregnancy', 'pregnant', 'postpartum']],
  ['Maternal-fetal medicine', ['maternal', 'fetal', 'prenatal']],
  ['Ophthalmology', ['ophthalm', 'retina', 'glaucoma', 'macular']],
  ['Dermatology', ['dermat', 'psoriasis', 'eczema', 'skin']],
  ['Musculoskeletal diseases', ['osteoarthritis', 'fracture', 'musculoskeletal', 'bone']],
  ['Urology', ['urolog', 'prostate', 'bladder', 'urinary']],
  ['Critical care', ['icu', 'critical care', 'ventilator', 'septic shock']],
  ['Surgery', ['surgical', 'surgery', 'postoperative']],
  ['Trauma & emergency care', ['trauma', 'emergency department', 'injury']]
];

export function suggestTherapeuticAreaFromIdea(rawIdea) {
  const text = String(rawIdea || '').toLowerCase();
  if (!text.trim()) return { primary: '', secondary: '' };

  const matches = KEYWORD_HINTS.filter(([, keywords]) =>
    keywords.some((kw) => text.includes(kw))
  ).map(([area]) => area);

  if (matches.length === 0) return { primary: 'Other', secondary: '' };
  return { primary: matches[0], secondary: matches[1] || '' };
}

export function normalizeTherapeuticArea(value) {
  if (!value) return '';
  return THERAPEUTIC_AREAS.includes(value) ? value : 'Other';
}
