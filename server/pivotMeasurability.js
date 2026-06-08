const CATEGORY_PATTERNS = {
  diagnosis: [
    /\bdiagnos/i,
    /\bicd\b/i,
    /\bhospitali[sz]ation/i,
    /\badmission/i,
    /\bfracture/i,
    /\bstroke\b/i,
    /\binfarction/i,
    /\bheart failure/i,
    /\bmyocardial/i,
    /\brenal failure/i,
    /\bkidney disease/i,
    /\bcancer\b/i,
    /\bmalignan/i,
    /\binfection/i,
    /\bpneumonia/i,
    /\bsepsis/i
  ],
  lab: [
    /\blab(oratory)?\b/i,
    /\bhba1c\b/i,
    /\begfr\b/i,
    /\bcreatinine/i,
    /\bglucose/i,
    /\bcholesterol/i,
    /\bldl\b/i,
    /\bhdl\b/i,
    /\btriglyceride/i,
    /\bhemoglobin/i,
    /\bplatelet/i,
    /\bwhite blood cell/i,
    /\bserum\b/i,
    /\bplasma\b/i
  ],
  prescription: [
    /\bpharmacy\b/i,
    /\bprescription\b/i,
    /\bmedication\b/i,
    /\bdrug\b/i,
    /\bfill\b/i,
    /\binhibitor/i,
    /\bagonist/i,
    /\btherapy\b/i,
    /\btreatment\b/i,
    /\bdispensing/i
  ],
  procedure: [
    /\bsurgery\b/i,
    /\bprocedure\b/i,
    /\bcatheter/i,
    /\bbiopsy\b/i,
    /\btransplant/i,
    /\brevascular/i,
    /\bstent\b/i,
    /\bimplant/i,
    /\boperation\b/i
  ],
  mortality: [/\bdeath\b/i, /\bmortality\b/i, /\ball-cause\b/i, /\bsurvival\b/i]
};

const PARTIAL_PATTERNS = [
  /\bquality of life\b/i,
  /\bqol\b/i,
  /\bsymptom\b/i,
  /\badherence\b/i,
  /\bpatient-reported\b/i,
  /\bfunctional status\b/i,
  /\bpain score\b/i,
  /\bdepression score\b/i,
  /\bseverity scale\b/i
];

function matchCategory(text) {
  const value = String(text || '').trim();
  if (!value) return null;

  for (const [category, patterns] of Object.entries(CATEGORY_PATTERNS)) {
    if (patterns.some((pattern) => pattern.test(value))) {
      return category;
    }
  }
  return null;
}

export function assessOutcomeMeasurability(outcomeText) {
  const text = String(outcomeText || '').trim();

  if (!text) {
    return { category: null, flag: 'Poor' };
  }

  if (PARTIAL_PATTERNS.some((pattern) => pattern.test(text))) {
    return { category: 'symptom_proxy', flag: 'Partial' };
  }

  const category = matchCategory(text);
  if (category) {
    return { category, flag: 'Capturable' };
  }

  return { category: null, flag: 'Poor' };
}

export const CATEGORY_LABELS = {
  diagnosis: 'diagnosis code',
  lab: 'lab value',
  prescription: 'prescription fill',
  procedure: 'procedure',
  mortality: 'mortality',
  symptom_proxy: 'symptom/proxy measure'
};
