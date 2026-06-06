export const WORKSPACES = [
  {
    id: 'idea',
    number: '01',
    label: 'Idea Discovery',
    shortLabel: 'Find Idea',
    stepIds: [1, 2, 4, 5],
    bg: 'var(--ws-idea-bg)',
    text: 'var(--ws-idea-text)',
    sub: 'var(--ws-idea-sub)'
  },
  {
    id: 'studyDesign',
    number: '02',
    label: 'Study Design Studio',
    shortLabel: 'Build Design',
    stepIds: [3, 6],
    bg: 'var(--ws-design-bg)',
    text: 'var(--ws-design-text)',
    sub: 'var(--ws-design-sub)'
  },
  {
    id: 'proposal',
    number: '03',
    label: 'Proposal Generator',
    shortLabel: 'Build Proposal',
    stepIds: [7, 8, 9],
    bg: 'var(--ws-proposal-bg)',
    text: 'var(--ws-proposal-text)',
    sub: 'var(--ws-proposal-sub)'
  },
  {
    id: 'trinetx',
    number: '04',
    label: 'TriNetX Study Builder',
    shortLabel: 'TriNetX Builder',
    stepIds: [],
    bg: 'var(--ws-trinetx-bg)',
    text: 'var(--ws-trinetx-text)',
    sub: 'var(--ws-trinetx-sub)'
  }
];

export const HANDS_OFF_STEP_ORDER = [1, 2, 3, 4, 6, 7, 8, 9];

export function getWorkspace(id) {
  return WORKSPACES.find((ws) => ws.id === id) || WORKSPACES[0];
}

export function getWorkspaceForStep(stepId) {
  return WORKSPACES.find((ws) => ws.stepIds.includes(stepId)) || WORKSPACES[0];
}

export function getFirstIncompleteStepInWorkspace(state, workspaceId) {
  const ws = getWorkspace(workspaceId);
  if (!ws.stepIds.length) return null;

  const incomplete = ws.stepIds.find((id) => !isStepDone(state, id));
  return incomplete ?? ws.stepIds[0];
}

function isStepDone(state, stepId) {
  switch (stepId) {
    case 1:
      return Boolean(state.studyType);
    case 2:
      return Object.values(state.pico).every((v) => String(v).trim());
    case 3: {
      const questions = state.designTemplate?.step3Questions || [];
      const allAnswered = questions.every((q) => String(state.step3Answers[q.id] || '').trim());
      return (
        allAnswered &&
        state.step3Inclusion.length >= 2 &&
        state.step3Exclusion.length >= 2 &&
        state.step3PsmCovariates.length >= 4
      );
    }
    case 4:
      return state.priorWork.length > 0 && state.noveltyAcknowledged;
    case 5:
      return true;
    case 6:
      return Boolean(state.indexEvent.description?.trim());
    case 7:
      return state.measurability.length > 0;
    case 8:
      return Object.keys(state.draft.sections).length > 0;
    case 9:
      return state.rubricGrades.length > 0;
    default:
      return false;
  }
}
