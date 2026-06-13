/**
 * Static MeSH heading lookup keyed by normalized phrase fragments.
 * Rules:
 *   [MH]       — full explosion (includes narrower concepts)
 *   [MH:noexp] — exact heading only, no explosion (use for very broad headings)
 *
 * Keys are lowercased and checked via substring match so partial inputs work
 * (e.g. "alzheimer's disease" matches the "alzheimer" key).
 */
const MESH_ENTRIES = [
  // Interventions / drug classes
  { keys: ['glp-1', 'glucagon-like peptide-1', 'liraglutide', 'semaglutide', 'dulaglutide', 'tirzepatide'],
    mesh: 'Glucagon-Like Peptide-1 Receptor Agonists[MH]' },
  { keys: ['dpp-4', 'dpp4', 'dipeptidyl peptidase', 'sitagliptin', 'linagliptin', 'alogliptin', 'saxagliptin'],
    mesh: 'Dipeptidyl-Peptidase IV Inhibitors[MH]' },
  { keys: ['sglt2', 'sglt-2', 'sodium-glucose cotransporter', 'empagliflozin', 'dapagliflozin', 'canagliflozin'],
    mesh: 'Sodium-Glucose Transporter 2 Inhibitors[MH]' },
  { keys: ['metformin'],
    mesh: 'Metformin[MH]' },
  { keys: ['sulfonylurea', 'glipizide', 'glimepiride', 'glyburide'],
    mesh: 'Hypoglycemic Agents[MH:noexp]' },
  { keys: ['statin', 'atorvastatin', 'rosuvastatin', 'simvastatin', 'pravastatin', 'hmg-coa'],
    mesh: 'Hydroxymethylglutaryl-CoA Reductase Inhibitors[MH]' },
  { keys: ['fibrate', 'fenofibrate', 'gemfibrozil'],
    mesh: 'Fibric Acids[MH]' },
  { keys: ['warfarin'],
    mesh: 'Warfarin[MH]' },
  { keys: ['doac', 'direct oral anticoagulant', 'apixaban', 'rivaroxaban', 'dabigatran', 'edoxaban'],
    mesh: 'Factor Xa Inhibitors[MH]' },
  { keys: ['il-17', 'secukinumab', 'ixekizumab', 'bimekizumab'],
    mesh: 'Interleukin-17[MH:noexp]' },
  { keys: ['tnf inhibitor', 'adalimumab', 'etanercept', 'certolizumab', 'tumor necrosis factor'],
    mesh: 'Tumor Necrosis Factor Inhibitors[MH]' },
  { keys: ['esketamine', 'ketamine'],
    mesh: 'Ketamine[MH]' },

  // Outcomes / disease endpoints
  { keys: ['myocardial infarction', 'heart attack'],
    mesh: 'Myocardial Infarction[MH:noexp]' },
  { keys: ['mace', 'major adverse cardiovascular'],
    mesh: 'Cardiovascular Diseases[MH:noexp]' },
  { keys: ['stroke', 'cerebrovascular accident', 'ischemic stroke'],
    mesh: 'Stroke[MH]' },
  { keys: ['heart failure'],
    mesh: 'Heart Failure[MH]' },
  { keys: ['mortality', 'all-cause mortality', 'death'],
    mesh: 'Mortality[MH]' },
  { keys: ['alzheimer', "alzheimer's"],
    mesh: 'Alzheimer Disease[MH]' },
  { keys: ['dementia', 'cognitive decline'],
    mesh: 'Dementia[MH]' },
  { keys: ['manic episode', 'mania', 'manic recurrence'],
    mesh: 'Bipolar Disorder[MH:noexp]' },
  { keys: ['depressive episode', 'depressive recurrence', 'major depressive disorder'],
    mesh: 'Depressive Disorder, Major[MH]' },
  { keys: ['depression', 'depressive disorder'],
    mesh: 'Depression[MH]' },
  { keys: ['copd exacerbation', 'copd', 'chronic obstructive pulmonary'],
    mesh: 'Pulmonary Disease, Chronic Obstructive[MH]' },
  { keys: ['new-onset diabetes', 'new onset diabetes', 'incident diabetes', 'incident t2dm'],
    mesh: 'Diabetes Mellitus, Type 2[MH:noexp]' },
  { keys: ['systemic embolism', 'embolism'],
    mesh: 'Embolism[MH]' },
  { keys: ['atrial fibrillation', 'afib', 'af'],
    mesh: 'Atrial Fibrillation[MH]' },
  { keys: ['suicide', 'suicidal'],
    mesh: 'Suicide[MH]' },

  // Population / disease states
  { keys: ['type 2 diabetes', 't2dm', 'type ii diabetes'],
    mesh: 'Diabetes Mellitus, Type 2[MH]' },
  { keys: ['bipolar disorder', 'bipolar', 'manic depressive'],
    mesh: 'Bipolar Disorder[MH]' },
  { keys: ['hyperlipidemia', 'dyslipidemia'],
    mesh: 'Hyperlipidemias[MH]' },
  { keys: ['psoriasis'],
    mesh: 'Psoriasis[MH]' },
  { keys: ['metabolic syndrome'],
    mesh: 'Metabolic Syndrome[MH]' },
  { keys: ['obesity', 'overweight'],
    mesh: 'Obesity[MH]' },
  { keys: ['hypertension', 'high blood pressure'],
    mesh: 'Hypertension[MH]' },
];

/**
 * Given an array of expanded term strings, return an array of unique MeSH
 * heading strings that match any of those terms.
 *
 * The function performs a substring search against each entry's key list so
 * partial / possessive forms ("Alzheimer's") resolve correctly.
 */
export function getMeshHeadings(terms) {
  const headings = new Set();

  for (const term of terms) {
    const lower = term.toLowerCase();
    for (const entry of MESH_ENTRIES) {
      if (entry.keys.some((k) => lower.includes(k))) {
        headings.add(entry.mesh);
      }
    }
  }

  return Array.from(headings);
}

/**
 * Build a PubMed OR-block from MeSH headings.
 * Returns '' if no headings match.
 */
export function buildMeshBlock(terms) {
  const headings = getMeshHeadings(terms);
  if (!headings.length) return '';
  return '(' + headings.join(' OR ') + ')';
}
