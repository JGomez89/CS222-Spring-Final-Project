import { isPicoCoreComplete } from './picoRequirements.js';

export const BUILDER_STAGES = ['idea', 'components-edit', 'components-refine', 'research'];

export function deriveBuilderStage(state) {
  if (state.builderStage && BUILDER_STAGES.includes(state.builderStage)) {
    if (state.builderStage === 'components-edit') return 'research';
    return state.builderStage;
  }

  const noveltyCheck = state.projectIntel?.checks?.novelty;
  if (noveltyCheck) return 'research';

  const hasComponents =
    Boolean(state.studyType) &&
    Boolean(String(state.therapeuticArea?.primary || '').trim()) &&
    isPicoCoreComplete(state.pico, state.studyType);

  if (hasComponents) return 'research';

  return 'idea';
}

export function isRefineStage(stage) {
  return stage === 'components-refine' || stage === 'research';
}

export function showResearchStage(stage) {
  return stage === 'research';
}
