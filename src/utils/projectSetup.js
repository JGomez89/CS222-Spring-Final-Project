export function isProjectSetupReady(state) {
  return (
    Boolean(state.studyType) &&
    Boolean(String(state.therapeuticArea?.primary || '').trim()) &&
    Boolean(String(state.rawIdea || '').trim())
  );
}

/** @deprecated use isProjectSetupReady */
export const isProjectSetupComplete = isProjectSetupReady;

export function isProjectSetupConfirmed(state) {
  if (state.projectSetupConfirmed) return true;
  // Returning sessions that already progressed past onboarding
  return state.builderStage !== 'idea';
}
