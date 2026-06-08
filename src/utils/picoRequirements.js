import { getStudyType } from '../data/studyTypes.js';

const DEFAULT_REQUIREMENTS = {
  population: 'required',
  outcome: 'required',
  exposure: 'required',
  comparator: 'required'
};

const REQUIREMENT_BADGE = {
  required: 'Required',
  optional: 'Optional',
  recommended: 'Recommended'
};

const NON_USER_COMPARATOR = /non[- ]?user|untreated|no treatment|without treatment|non[- ]?use/i;

const PICO_CORE_FIELDS = ['population', 'exposure', 'comparator', 'outcome'];

export function getPicoRequirements(studyTypeId) {
  const type = getStudyType(studyTypeId);
  return type?.picoRequirements || DEFAULT_REQUIREMENTS;
}

export function getRequirementBadge(requirement) {
  return REQUIREMENT_BADGE[requirement] || 'Required';
}

export function isPicoFieldFilled(pico, field) {
  return Boolean(String(pico?.[field] || '').trim());
}

export function isPicoCoreComplete(pico, studyTypeId) {
  if (!pico) return false;
  const req = getPicoRequirements(studyTypeId);
  return PICO_CORE_FIELDS.every((field) => {
    if (req[field] === 'required') {
      return isPicoFieldFilled(pico, field);
    }
    return true;
  });
}

export function getPicoBlockers(state) {
  const blockers = [];
  if (!state.studyType) blockers.push('Select a study type.');
  if (!String(state.therapeuticArea?.primary || '').trim()) {
    blockers.push('Select a primary therapeutic area.');
  }

  const req = getPicoRequirements(state.studyType);
  const pico = state.pico || {};

  if (req.population === 'required' && !isPicoFieldFilled(pico, 'population')) {
    blockers.push('Fill in Population.');
  }
  if (req.exposure === 'required' && !isPicoFieldFilled(pico, 'exposure')) {
    blockers.push('Fill in Intervention / Exposure.');
  }
  if (req.comparator === 'required' && !isPicoFieldFilled(pico, 'comparator')) {
    blockers.push('Fill in Comparator.');
  }
  if (req.outcome === 'required' && !isPicoFieldFilled(pico, 'outcome')) {
    blockers.push('Fill in Outcome.');
  }

  return blockers;
}

export function getPicoValidationWarnings(pico, studyTypeId) {
  const warnings = [];
  const req = getPicoRequirements(studyTypeId);
  const type = getStudyType(studyTypeId);

  if (req.comparator === 'recommended' && !isPicoFieldFilled(pico, 'comparator')) {
    warnings.push('Comparator is recommended for drug safety studies — consider specifying an active comparator.');
  }

  if (type?.designTemplate?.activeComparatorRequired && isPicoFieldFilled(pico, 'comparator')) {
    const comparator = String(pico.comparator || '');
    if (NON_USER_COMPARATOR.test(comparator)) {
      warnings.push('Active comparator required — non-user or untreated comparator may trigger rubric auto-fail.');
    }
  }

  return warnings;
}

export function getPicoHelperText(studyTypeId) {
  const req = getPicoRequirements(studyTypeId);
  const parts = ['Population and outcome are always required.'];

  if (req.exposure === 'required' && req.comparator === 'required') {
    parts.push('Intervention and comparator are required for this study type.');
  } else if (req.exposure === 'required' && req.comparator === 'recommended') {
    parts.push('Intervention is required; comparator is recommended.');
  } else {
    parts.push('Intervention and comparator are optional for this study type.');
  }

  parts.push('Timeframe is set in the Feasibility Check step.');
  return parts.join(' ');
}

export function isOptionalEmptyPicoField(field, pico, studyTypeId) {
  const req = getPicoRequirements(studyTypeId);
  const requirement = req[field];
  return (requirement === 'optional' || requirement === 'recommended') && !isPicoFieldFilled(pico, field);
}

export function getFieldRequirementLabel(field, studyTypeId) {
  return getRequirementBadge(getPicoRequirements(studyTypeId)[field]);
}
