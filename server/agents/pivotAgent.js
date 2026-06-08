import { callLLM } from './llmClient.js';
import { validatePivotCoherence } from './pivotCoherence.js';
import { formatGapForPayload, formatGapForPrompt } from '../utils/gapFormat.js';
import { assessOutcomeMeasurability, CATEGORY_LABELS } from '../pivotMeasurability.js';

const PICO_KEYS = ['population', 'exposure', 'comparator', 'outcome'];

const PIVOT_SYSTEM_PROMPT = `You help researchers find open gaps in TriNetX observational study design.
Given pinned, soft-pinned, and pivot PICO axes, return strict JSON:
{
  "variants": [
    {
      "id": "v1",
      "label": "",
      "spec": { "population": "", "exposure": "", "comparator": "", "outcome": "" },
      "specificAim": "",
      "noveltyFlag": "novel|adjacent|high",
      "measurabilityFlags": ["Capturable|Partial|Poor"],
      "rationale": ""
    }
  ]
}

Rules:
- Return 3-4 variants. Do not fabricate cohort sizes.
- Each variant spec must include complete sentence-level P, I, C, O statements suitable for a research proposal — not placeholders.
- Copy pinnedAxes (hard pins) values verbatim from input pico into spec.
- softPinnedAxes may be rewritten for clinical coherence with upstream pivots; explain any soft-pinned changes in rationale.
- Rewrite pivotAxes fields with concrete, EHR-measurable alternatives that reduce overlap with priorWork and address the remainingGap.
- Optional empty I/C fields may remain empty when appropriate for the study type.
- All variants must remain clinically appropriate for the stated therapeutic area.
- The gap narrative explains why the current PICO is saturated. Generate variants that address the specific hole named in remainingGap, not just reduce overlap with prior paper titles.
- Do not modify timeframe or temporal specifications; those are handled elsewhere.
- specificAim: one sentence stating the primary research question (also called a Specific Aim in NSF/NIH proposals) that integrates the variant's P, I, C, and O into a single testable question.
- When customPivotPrompt is provided, at least one variant must reflect that direction while respecting pinned axes and clinical coherence.`;

function buildSpecificAim(spec = {}) {
  const population = String(spec.population || '').trim();
  const exposure = String(spec.exposure || '').trim();
  const comparator = String(spec.comparator || '').trim();
  const outcome = String(spec.outcome || '').trim();

  if (!population && !exposure && !outcome) {
    return 'Research question pending.';
  }

  const comparatorPhrase = comparator ? ` compared with ${comparator}` : '';
  const intervention = exposure || 'the index exposure';
  const outcomePhrase = outcome || 'the primary outcome';

  return `Among ${population || 'the target population'}, does ${intervention}${comparatorPhrase} affect ${outcomePhrase}?`;
}

function trimPico(pico = {}) {
  return PICO_KEYS.reduce((acc, key) => {
    acc[key] = String(pico[key] || '').trim();
    return acc;
  }, {});
}

function detectSoftPinnedChanges(merged, base, softPinnedAxes = [], softPinnedValues = {}) {
  return (softPinnedAxes || []).filter((key) => {
    const original = String(softPinnedValues[key] ?? base[key] ?? '').trim();
    const next = String(merged[key] || '').trim();
    return original !== next;
  });
}

function normalizeVariant(
  variant,
  pico,
  pinnedAxes = [],
  pivotAxes = [],
  softPinnedAxes = [],
  softPinnedValues = {}
) {
  const base = trimPico(pico);
  const merged = trimPico({ ...base, ...(variant?.spec || variant || {}) });

  (pinnedAxes || []).forEach((key) => {
    if (PICO_KEYS.includes(key)) {
      merged[key] = base[key];
    }
  });

  const softPinnedChanges = detectSoftPinnedChanges(merged, base, softPinnedAxes, softPinnedValues);
  const outcomeMeasurability = assessOutcomeMeasurability(merged.outcome);

  return {
    id: String(variant?.id || 'v1'),
    label: String(variant?.label || 'Pivot variant').trim(),
    spec: merged,
    noveltyFlag: ['novel', 'adjacent', 'high'].includes(variant?.noveltyFlag)
      ? variant.noveltyFlag
      : 'adjacent',
    measurabilityFlags: [outcomeMeasurability.flag],
    outcomeMeasurability,
    rationale: String(variant?.rationale || '').trim(),
    specificAim: String(variant?.specificAim || '').trim() || buildSpecificAim(merged),
    pivotAxes: [...(pivotAxes || [])],
    softPinnedChanges
  };
}

function normalizeVariants(variants, pico, pinnedAxes, pivotAxes, softPinnedAxes, softPinnedValues) {
  return variants.map((v, i) =>
    normalizeVariant(
      { ...v, id: v.id || `v${i + 1}` },
      pico,
      pinnedAxes,
      pivotAxes,
      softPinnedAxes,
      softPinnedValues
    )
  );
}

const FALLBACK_PIVOT_TEXT = {
  population: (pico) =>
    pico.population
      ? `${pico.population}, restricted to adults with at least 12 months of continuous EHR enrollment before index`
      : 'Adults with the condition of interest and at least 12 months of continuous EHR enrollment before index',
  exposure: (pico) =>
    pico.exposure
      ? `${pico.exposure}, defined using pharmacy fill records with a 90-day grace period`
      : 'Index exposure defined using pharmacy fill records with a 90-day grace period',
  comparator: (pico) =>
    pico.comparator
      ? `${pico.comparator}, matched on age, sex, and calendar year of index`
      : 'Active comparator patients matched on age, sex, and calendar year of index',
  outcome: (pico) =>
    pico.outcome
      ? `${pico.outcome.replace(/\.$/, '')}, assessed as a first occurrence after a 30-day landmark period`
      : 'Primary outcome assessed as a first occurrence after a 30-day landmark period'
};

function buildFallbackVariants(pico, pinnedAxes = [], pivotAxes = [], softPinnedAxes = [], softPinnedValues = {}) {
  const base = trimPico(pico);
  const primaryPivot = pivotAxes[0] || softPinnedAxes[0] || 'outcome';
  const secondaryPivot =
    pivotAxes[1] ||
    softPinnedAxes.find((key) => key !== primaryPivot) ||
    (primaryPivot === 'population' ? 'outcome' : 'population');
  const tertiaryPivot =
    ['comparator', 'outcome', 'exposure'].find(
      (key) => key !== primaryPivot && key !== secondaryPivot && !pinnedAxes.includes(key)
    ) || 'comparator';

  const makeSpec = (changes) => {
    const spec = { ...base, ...changes };
    (pinnedAxes || []).forEach((key) => {
      if (PICO_KEYS.includes(key)) spec[key] = base[key];
    });
    return spec;
  };

  const variants = [
    {
      id: 'v1',
      label: `Refined ${primaryPivot}`,
      spec: makeSpec({ [primaryPivot]: FALLBACK_PIVOT_TEXT[primaryPivot](base) }),
      noveltyFlag: 'novel',
      measurabilityFlags: ['Capturable'],
      rationale: `Rewrites the ${primaryPivot} component with a more specific, EHR-measurable definition while preserving hard-pinned axes.`
    },
    {
      id: 'v2',
      label: `Combined ${primaryPivot} + ${secondaryPivot} pivot`,
      spec: makeSpec({
        [primaryPivot]: FALLBACK_PIVOT_TEXT[primaryPivot](base),
        [secondaryPivot]: FALLBACK_PIVOT_TEXT[secondaryPivot](base)
      }),
      noveltyFlag: 'adjacent',
      measurabilityFlags: ['Partial'],
      rationale: `Adjusts both ${primaryPivot} and ${secondaryPivot} to move away from saturated prior work while keeping core study intent.`
    },
    {
      id: 'v3',
      label: `Alternative ${tertiaryPivot} framing`,
      spec: makeSpec({ [tertiaryPivot]: FALLBACK_PIVOT_TEXT[tertiaryPivot](base) }),
      noveltyFlag: 'adjacent',
      measurabilityFlags: ['Capturable'],
      rationale: `Reframes ${tertiaryPivot} to differentiate from prior work while preserving the student's therapeutic focus.`
    }
  ];

  return normalizeVariants(variants, base, pinnedAxes, pivotAxes, softPinnedAxes, softPinnedValues);
}

export async function generatePivotVariants({
  pico,
  pinnedAxes,
  pivotAxes,
  softPinnedAxes,
  softPinnedValues,
  priorWork,
  studyType,
  gap,
  therapeuticArea,
  customPivotPrompt
}) {
  const safePico = trimPico(pico);
  const safePinned = Array.isArray(pinnedAxes) ? pinnedAxes : [];
  const safePivot = Array.isArray(pivotAxes) ? pivotAxes : [];
  const safeSoftPinned = Array.isArray(softPinnedAxes) ? softPinnedAxes : [];
  const safeSoftPinnedValues =
    softPinnedValues && typeof softPinnedValues === 'object' ? softPinnedValues : {};
  const gapPayload = formatGapForPayload(gap);
  const gapText = formatGapForPrompt(gap);

  let parsed = null;
  try {
    parsed = await callLLM({
      system: PIVOT_SYSTEM_PROMPT,
      user: JSON.stringify(
        {
          pico: safePico,
          pinnedAxes: safePinned,
          softPinnedAxes: safeSoftPinned,
          softPinnedValues: safeSoftPinnedValues,
          pivotAxes: safePivot,
          priorWork,
          studyType,
          therapeuticArea,
          gap: gapPayload,
          gapNarrative: gapText,
          customPivotPrompt: String(customPivotPrompt || '').trim() || undefined
        },
        null,
        2
      ),
      responseFormat: 'json'
    });
  } catch {
    parsed = null;
  }

  let variants;
  if (parsed?.variants?.length) {
    variants = normalizeVariants(
      parsed.variants,
      safePico,
      safePinned,
      safePivot,
      safeSoftPinned,
      safeSoftPinnedValues
    );
  } else {
    variants = buildFallbackVariants(
      safePico,
      safePinned,
      safePivot,
      safeSoftPinned,
      safeSoftPinnedValues
    );
  }

  variants = await validatePivotCoherence(variants, safePico, therapeuticArea);

  return { variants, coherenceChecked: true };
}

export { CATEGORY_LABELS };
