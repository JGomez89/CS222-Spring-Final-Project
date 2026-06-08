const STUDY_TYPE_TO_MODULE = {
  tte: 'target_trial_emulation',
  ce: 'comparative_effectiveness',
  da: 'disease_association',
  de: 'descriptive',
  ds: 'drug_safety',
  rd: 'rare_disease'
};

export function studyTypeToModule(studyTypeId) {
  return STUDY_TYPE_TO_MODULE[studyTypeId] || studyTypeId;
}

export function adaptPicoFields(state) {
  const pico = state.pico || {};
  const confounders = (state.confounders || [])
    .filter((c) => c.type === 'confounder')
    .map((c) => ({
      name: c.variable || c.name || '',
      role: 'confounder',
      rationale: c.rationale || ''
    }));

  return {
    therapeuticArea: state.therapeuticArea?.primary || '',
    therapeuticAreaSecondary: state.therapeuticArea?.secondary || undefined,
    studyType: studyTypeToModule(state.studyType),
    population: pico.population || '',
    intervention: pico.exposure || '',
    comparator: pico.comparator || '',
    outcome: pico.outcome || '',
    indexEvent: state.indexEvent?.description || pico.indexEvent || '',
    washoutPeriod:
      state.indexEvent?.washoutMonths != null
        ? `${state.indexEvent.washoutMonths} months`
        : pico.washoutPeriod || '',
    followUpDuration: pico.timeframe || '',
    confounderList: confounders.length ? confounders : pico.confounderList,
    inclusionCriteria: state.cohortA?.inclusion?.map((c) => c.text || c) || pico.inclusionCriteria,
    exclusionCriteria: state.cohortA?.exclusion?.map((c) => c.text || c) || pico.exclusionCriteria
  };
}
