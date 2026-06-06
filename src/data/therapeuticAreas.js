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

export const THERAPEUTIC_AREA_PLACEHOLDER = 'Select therapeutic area…';

export const THERAPEUTIC_AREA_NONE = '';

export function formatTherapeuticAreaLabel(primary, secondary) {
  if (!primary) return '';
  if (secondary) return `${primary} · ${secondary}`;
  return primary;
}
