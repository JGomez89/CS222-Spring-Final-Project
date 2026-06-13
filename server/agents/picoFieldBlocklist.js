// Terms that belong exclusively in the O-block (outcome). If these appear in
// the I or C expansion they are almost certainly a term-bleed artefact.
export const OUTCOME_ONLY_TERMS = new Set([
  'mace',
  'major adverse cardiovascular event',
  'major adverse cardiovascular events',
  'cardiovascular event',
  'cardiovascular outcome',
  'myocardial infarction',
  'stroke',
  'cerebrovascular accident',
  'mortality',
  'death',
  'all-cause mortality',
  'cardiovascular death',
  'cardiac death',
  'cv death',
  'hospitalization',
  'heart failure hospitalization',
  'hospitalization for heart failure',
  'dementia',
  'alzheimer',
  "alzheimer's disease",
  'alzheimer disease',
  'cognitive decline',
  'depressive episode',
  'depressive recurrence',
  'manic episode',
  'manic recurrence',
  'copd exacerbation',
  'new-onset diabetes',
  'new onset diabetes',
  'incident diabetes',
  'systemic embolism',
  'ischemic stroke',
  'bleeding',
  'major bleeding',
  'fracture',
]);

// Terms that belong exclusively in the I or C block (intervention/comparator).
// If these appear in the O-block they are almost certainly a term-bleed artefact.
export const INTERVENTION_ONLY_TERMS = new Set([
  'semaglutide',
  'liraglutide',
  'dulaglutide',
  'tirzepatide',
  'ozempic',
  'wegovy',
  'rybelsus',
  'victoza',
  'saxenda',
  'mounjaro',
  'zepbound',
  'glp-1',
  'glp-1 receptor agonist',
  'glp-1 ra',
  'glucagon-like peptide-1',
  'sitagliptin',
  'linagliptin',
  'saxagliptin',
  'alogliptin',
  'januvia',
  'nesina',
  'dpp-4',
  'dpp4',
  'dipeptidyl peptidase-4',
  'dpp-4 inhibitor',
  'empagliflozin',
  'dapagliflozin',
  'canagliflozin',
  'sglt2',
  'sglt-2',
  'sglt2 inhibitor',
  'sodium-glucose cotransporter-2',
  'metformin',
  'sulfonylurea',
  'glipizide',
  'glimepiride',
  'glyburide',
  'insulin',
  'statin',
  'atorvastatin',
  'rosuvastatin',
  'simvastatin',
  'pravastatin',
  'fibrate',
  'fenofibrate',
  'gemfibrozil',
  'hmg-coa reductase inhibitor',
  'warfarin',
  'apixaban',
  'rivaroxaban',
  'dabigatran',
  'edoxaban',
  'doac',
  'direct oral anticoagulant',
  'secukinumab',
  'ixekizumab',
  'bimekizumab',
  'adalimumab',
  'etanercept',
  'certolizumab',
  'il-17 inhibitor',
  'tnf inhibitor',
  'esketamine',
  'ketamine',
  'spravato',
]);

/**
 * Returns true if a normalized (lowercase) term is a known outcome term
 * that should not appear in an intervention or comparator block.
 */
export function isOutcomeTerm(term) {
  const t = term.toLowerCase().trim();
  if (OUTCOME_ONLY_TERMS.has(t)) return true;
  // substring match for common outcome phrases
  if (/\b(mortalit|death|hospitali[sz]|exacerbat|recurrence|incidence)\b/i.test(t)) return true;
  return false;
}

/**
 * Returns true if a normalized (lowercase) term is a known drug/intervention
 * that should not appear in an outcome block.
 */
export function isInterventionTerm(term) {
  const t = term.toLowerCase().trim();
  if (INTERVENTION_ONLY_TERMS.has(t)) return true;
  // match brand-name pattern fragments
  if (/\b(mab|tinib|gliptin|flozin|glutide|parib)\b/i.test(t)) return true;
  return false;
}

/**
 * Given two arrays of terms (iTerms, oTerms), remove from each any term that
 * belongs to the other block. Drug/procedure terms never stay in O; outcome
 * terms never stay in I.
 *
 * Returns { iTerms: string[], oTerms: string[] }
 */
export function dedupeCrossBlocks({ iTerms = [], cTerms = [], oTerms = [], pTerms = [] }) {
  const cleanI = iTerms.filter((t) => !isOutcomeTerm(t));
  const cleanC = cTerms.filter((t) => !isOutcomeTerm(t));
  const cleanO = oTerms.filter((t) => !isInterventionTerm(t));
  const cleanP = pTerms.filter((t) => !isInterventionTerm(t) && !isOutcomeTerm(t));

  // Shared-term cross-block dedup: if a term appears in both I and O, remove from O
  const iSet = new Set(cleanI.map((t) => t.toLowerCase()));
  const cSet = new Set(cleanC.map((t) => t.toLowerCase()));
  const finalO = cleanO.filter((t) => !iSet.has(t.toLowerCase()) && !cSet.has(t.toLowerCase()));

  return { iTerms: cleanI, cTerms: cleanC, oTerms: finalO, pTerms: cleanP };
}
