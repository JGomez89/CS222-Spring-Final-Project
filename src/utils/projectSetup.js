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
  return Boolean(state.projectSetupConfirmed || state.refinementSessionId);
}
