export function computeDesignReadiness(phase2State) {
  const elements = {
    indexEventDefined: Boolean(phase2State?.indexEventDefined),
    washoutPeriodDefined: Boolean(phase2State?.washoutPeriodDefined),
    confounderListPresent: Boolean(phase2State?.confounderListPresent),
    inclusionCriteriaPresent: Boolean(phase2State?.inclusionCriteriaPresent),
    mentorCheckpointAcknowledged: Boolean(phase2State?.mentorCheckpointAcknowledged)
  };
  const complete = Object.values(elements).every(Boolean);
  return { status: complete ? 'complete' : 'incomplete', isHardBlock: false, elements };
}
