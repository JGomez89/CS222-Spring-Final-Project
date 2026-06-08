import { suggestCodes } from './codeAgent.js';

const PRO_OUTCOME = /quality of life|patient satisfaction|questionnaire|PRO\b/i;

export async function runCodeValidityCheck({ outcome, studyType, pico }) {
  const outcomeLabel = String(outcome || pico?.outcome || '').trim();
  if (!outcomeLabel) {
    return {
      status: 'fail',
      outcomeLabel: '',
      codeableAs: null,
      codeSystem: null,
      issue: 'Outcome not specified.'
    };
  }

  if (PRO_OUTCOME.test(outcomeLabel)) {
    return {
      status: 'fail',
      outcomeLabel,
      codeableAs: null,
      codeSystem: null,
      issue: 'Quality of life / PRO outcomes have no standard EHR code.'
    };
  }

  const result = await suggestCodes({
    fieldType: 'outcome',
    description: outcomeLabel,
    pico: pico || { outcome: outcomeLabel }
  });
  const best = result.suggestions?.[0];
  if (best?.captureQuality === 'poor') {
    return {
      status: 'fail',
      outcomeLabel,
      codeableAs: best.label,
      codeSystem: best.system?.includes('ICD') ? 'ICD-10' : best.system,
      issue: 'Outcome poorly captured in EHR.'
    };
  }

  return {
    status: 'pass',
    outcomeLabel,
    codeableAs: best ? `${best.system} ${best.code} (${best.label})` : 'ICD-10 / RxNorm cluster',
    codeSystem: best?.system?.includes('ICD') ? 'ICD-10' : 'RxNorm',
    issue: null
  };
}
