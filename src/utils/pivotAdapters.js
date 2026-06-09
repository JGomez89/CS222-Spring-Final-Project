/** @typedef {import('../types/pivot.ts').PICOAxis} PICOAxis */
/** @typedef {import('../types/pivot.ts').PICOValues} PICOValues */
/** @typedef {import('../types/pivot.ts').PivotSuggestion} PivotSuggestion */

const PICO_KEYS = ['population', 'exposure', 'comparator', 'outcome'];

export const AXIS_KEY_MAP = {
  population: 'P',
  exposure: 'I',
  comparator: 'C',
  outcome: 'O'
};

export const KEY_FROM_AXIS = {
  P: 'population',
  I: 'exposure',
  C: 'comparator',
  O: 'outcome'
};

const AXIS_ORDER = ['P', 'I', 'C', 'O'];

/** @param {{ population?: string; exposure?: string; comparator?: string; outcome?: string }} pico */
export function picoToValues(pico = {}) {
  return {
    P: String(pico.population || '').trim(),
    I: String(pico.exposure || '').trim(),
    C: String(pico.comparator || '').trim(),
    O: String(pico.outcome || '').trim()
  };
}

/** @param {PICOValues} values */
export function valuesToPico(values = {}) {
  return {
    population: values.P || '',
    exposure: values.I || '',
    comparator: values.C || '',
    outcome: values.O || ''
  };
}

/** @param {string} key @returns {PICOAxis} */
export function axisKeyToPICOAxis(key) {
  return AXIS_KEY_MAP[key] || 'P';
}

/** @param {PICOAxis} axis @returns {string} */
export function picoAxisToKey(axis) {
  return KEY_FROM_AXIS[axis] || 'population';
}

/** @param {Record<string, { pinned?: boolean }>} pivotAxes */
export function pivotAxesToPinnedAxes(pivotAxes = {}) {
  return PICO_KEYS.filter((key) => pivotAxes[key]?.pinned === true).map((key) => AXIS_KEY_MAP[key]);
}

/** @param {Record<string, { pinned?: boolean }>} pivotAxes */
export function allAxesPinned(pivotAxes = {}) {
  return PICO_KEYS.every((key) => pivotAxes[key]?.pinned === true);
}

/**
 * @param {object} variant
 * @param {object} currentPico
 * @param {object} [baselinePico]
 * @returns {PivotSuggestion & { spec: object; label?: string; specificAim?: string }}
 */
export function variantToSuggestion(variant, currentPico, baselinePico) {
  const spec = variant?.spec || variant || {};
  const base = baselinePico || currentPico || {};

  let changedKey = variant?.changedAxis
    ? picoAxisToKey(variant.changedAxis)
    : null;

  if (!changedKey) {
    changedKey =
      PICO_KEYS.find((key) => String(base[key] || '').trim() !== String(spec[key] || '').trim()) ||
      'outcome';
  }

  const changedAxis = axisKeyToPICOAxis(changedKey);
  const unchangedAxes = AXIS_ORDER.filter((axis) => {
    const key = picoAxisToKey(axis);
    return String(base[key] || '').trim() === String(spec[key] || '').trim();
  });

  return {
    changedAxis,
    currentValue: String(base[changedKey] || ''),
    proposedValue: String(spec[changedKey] || ''),
    rationale: String(variant?.rationale || '').trim(),
    unchangedAxes,
    generatedAt: new Date().toISOString(),
    spec,
    label: variant?.label,
    specificAim: variant?.specificAim
  };
}

/** @param {PICOValues} values */
export function compactPicoSummary(values) {
  const parts = [
    values.P ? `P: ${values.P}` : null,
    values.I ? `I: ${values.I}` : null,
    values.C ? `C: ${values.C}` : null,
    values.O ? `O: ${values.O}` : null
  ].filter(Boolean);
  return parts.join(' | ') || 'Empty PICO';
}
