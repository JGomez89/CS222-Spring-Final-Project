import { buildTriNetXQueryGuidance, computeNSufficiencyVerdict } from './trinetxQueryGuidance.js';
import { adaptPicoFields } from './picoAdapter.js';

export function createInitialProjectIntel() {
  return {
    summary: null,
    researchCorpus: null,
  checks: {
    coherency: null,
    novelty: null,
    feasibility: null,
    specificity: null,
    designReadiness: null,
    temporalSpecificity: null,
    rubric: null
  },
    trinetxPatientN: null,
    lastFieldChange: 0,
    checksRunAt: 0,
    checksRunning: { fast: false, slow: false },
    advancementGate: null
  };
}

export function mergeFeasibilityCheck({ codeLayer, rarityLayer, pico, trinetxPatientN }) {
  const queryGuidance = buildTriNetXQueryGuidance(pico);
  const patientN = trinetxPatientN != null ? Number(trinetxPatientN) : undefined;
  const trinetxLayer = {
    status: patientN > 0 ? 'entered' : 'pending',
    queryGuidance,
    ...(patientN > 0 ? { patientN, nSufficiencyVerdict: computeNSufficiencyVerdict(patientN) } : {})
  };

  const statuses = [codeLayer?.status, rarityLayer?.status];
  const worst = statuses.includes('fail') ? 'fail' : statuses.includes('warn') ? 'warn' : 'pass';

  return {
    status: worst,
    isHardBlock: false,
    layers: {
      codeValidity: codeLayer,
      rarityEstimate: rarityLayer,
      trinetxPrompt: trinetxLayer
    },
    runAt: Date.now()
  };
}

export function deriveDesignReadiness(state) {
  const confounders = (state.confounders || []).filter((c) => c.type === 'confounder');
  const inclusions = (state.cohortA?.inclusion || []).filter((c) => String(c.text || c).trim());
  const exclusions = (state.cohortA?.exclusion || []).filter((c) => String(c.text || c).trim());
  const elements = {
    indexEventDefined: Boolean(String(state.indexEvent?.description || '').trim()),
    washoutPeriodDefined: state.indexEvent?.washoutMonths != null,
    confounderListPresent: confounders.length >= 3,
    inclusionCriteriaPresent: inclusions.length >= 2 && exclusions.length >= 1,
    mentorCheckpointAcknowledged: Boolean(state.mentorCheckpoint?.acknowledged)
  };
  const complete = Object.values(elements).every(Boolean);
  return { status: complete ? 'complete' : 'incomplete', isHardBlock: false, elements };
}

export function getPicoForApi(state) {
  return adaptPicoFields(state);
}

export function buildTemporalSpecificityPayload(state) {
  const indexParts = [
    state.indexEvent?.description,
    state.indexEvent?.timeZero
  ].filter((v) => String(v || '').trim());
  const washout =
    state.indexEvent?.washoutMonths != null
      ? `${state.indexEvent.washoutMonths} months prior to index`
      : '';
  const followParts = [
    state.pico?.timeframe,
    ...(state.followUp?.censoringConditions || []).map((c) => String(c).trim()).filter(Boolean)
  ].filter((v) => String(v || '').trim());
  if (state.followUp?.endDays) {
    followParts.unshift(`follow-up through day ${state.followUp.endDays}`);
  }
  return {
    indexEvent: indexParts.join('; '),
    washoutPeriod: washout,
    followUpDuration: followParts.join('; ')
  };
}
