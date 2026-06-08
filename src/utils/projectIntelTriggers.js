export function getProjectComponentFingerprint(state) {
  return JSON.stringify({
    studyType: state.studyType,
    therapeuticArea: state.therapeuticArea,
    pico: state.pico
  });
}

export function getDesignReadinessFingerprint(state) {
  return JSON.stringify({
    activePhase: state.activePhase,
    indexEvent: state.indexEvent,
    confounders: state.confounders,
    cohortA: state.cohortA,
    mentorAcknowledged: state.mentorCheckpoint?.acknowledged
  });
}

export function getTemporalFingerprint(state) {
  return JSON.stringify({
    indexEvent: state.indexEvent,
    followUp: state.followUp,
    timeframe: state.pico?.timeframe
  });
}
