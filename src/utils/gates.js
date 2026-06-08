import { getStudyType } from '../data/studyTypes.js';
import { getPhase, getFirstToolInPhase, normalizeToolId } from '../data/phases.js';
import { GAP_PARTS, isGapComplete, normalizeGapSection } from './gapStatement.js';
import { getPicoReviewBlockers, isPicoReviewComplete } from './picoReview.js';
import { isGatesBypassed } from './devBypass.js';

const COMPOUND_PATTERNS = [
  /\band\b.*\b(and|also|additionally)\b/i,
  /\b(first|second|third)\b.*\b(aim|objective|question)\b/i,
  /\b\d+\.\s/,
  /;\s*however/i
];

export function hasCompoundQuestion(text) {
  const value = String(text || '').trim();
  if (!value) return false;
  return COMPOUND_PATTERNS.some((pattern) => pattern.test(value));
}

export function isPicoComplete(pico, studyTypeId) {
  if (!pico) return false;
  return isPicoCoreComplete(pico, studyTypeId) && String(pico.timeframe || '').trim();
}

function getIntelChecks(state) {
  return state.projectIntel?.checks || {};
}

export function isToolComplete(state, toolId) {
  const checks = getIntelChecks(state);

  switch (toolId) {
    case 'picoBuilder':
    case 'pico':
    case 'gapPivot':
    case 'noveltyAgent':
    case 'pivotExplorer':
    case 'gapIdentifier':
    case 'picoRefiner':
      return (
        (checks.novelty?.priorWork?.length > 0 || checks.novelty?.papersFound > 0) &&
        checks.novelty.status !== 'fail' &&
        isGapComplete(state.gap) &&
        isPicoReviewComplete(state)
      );
    case 'feasibilityChecker':
      return (
        Boolean(String(state.pico?.timeframe || '').trim()) &&
        checks.feasibility != null &&
        checks.feasibility.status !== 'fail'
      );
    case 'templateMatcher':
      return Boolean(state.templateStudy) || state.skippedTools?.includes('templateMatcher');
    case 'indexEventBuilder': {
      const type = getStudyType(state.studyType);
      const washoutOk = !type?.designTemplate?.newUserDesignRequired || state.indexEvent?.washoutMonths != null;
      return (
        Boolean(String(state.indexEvent?.description || '').trim()) &&
        Boolean(String(state.indexEvent?.timeZero || '').trim()) &&
        state.followUp?.endDays > 0 &&
        (state.followUp?.censoringConditions?.length || 0) >= 1 &&
        washoutOk
      );
    }
    case 'confounderClassifier': {
      const type = getStudyType(state.studyType);
      const confounders = (state.confounders || []).filter((c) => c.type === 'confounder');
      return type?.designTemplate?.psmRequired ? confounders.length >= 4 : confounders.length >= 1;
    }
    case 'cohortDefinition':
      return (
        (state.cohortA?.inclusion || []).filter((c) => String(c.text || c).trim()).length >= 2 &&
        (state.cohortA?.exclusion || []).filter((c) => String(c.text || c).trim()).length >= 2 &&
        (state.cohortB?.inclusion || []).filter((c) => String(c.text || c).trim()).length >= 2 &&
        (state.cohortB?.exclusion || []).filter((c) => String(c.text || c).trim()).length >= 2 &&
        Boolean(state.cohortB?.comparatorType)
      );
    case 'mentorCheckpoint':
      return Boolean(state.mentorCheckpoint?.acknowledged);
    case 'backgroundWriter':
      return Boolean(String(state.draft?.sections?.significance?.content || '').trim());
    case 'methodsWriter':
      return Boolean(String(state.draft?.sections?.methods?.content || '').trim());
    case 'limitationsGenerator':
      return (
        (state.measurability || []).length > 0 &&
        !(state.measurability || []).some(
          (row) => row.capture === 'poor' && !row.proxy && !row.flaggedAsLimitation
        )
      );
    case 'rubricGrader':
      return (
        checks.rubric != null &&
        (checks.rubric.autoFailsTriggered?.length === 0)
      );
    case 'proposalAssembler':
      return Object.keys(state.draft?.sections || {}).length >= 5;
    case 'broaderImpactWriter':
      return state.skippedTools?.includes('broaderImpactWriter') || Boolean(String(state.draft?.sections?.broaderImpact?.content || '').trim());
    case 'cohortVisualizer':
      return Boolean(state.cohortDiagramSpec?.nodes?.length);
    case 'queryBuilderGuide':
      return Boolean(state.queryStructure?.cohortA);
    case 'temporalMapper':
      return Boolean(state.temporalMap?.relationships?.length);
    case 'analysisChecklist':
      return (state.analysisChecklist || []).every((item) => item.confirmed);
    default:
      return false;
  }
}

export function isPhaseUnlocked(state, phaseId) {
  if (isGatesBypassed(state)) return true;

  const checks = getIntelChecks(state);

  if (phaseId === 1) return true;
  if (phaseId === 2) {
    const coherencyOk = !checks.coherency || checks.coherency.status !== 'fail';
    return coherencyOk && getPhase(1).tools.every((t) => t.optional || isToolComplete(state, t.id));
  }
  if (phaseId === 3) {
    return isPhaseUnlocked(state, 2) && isToolComplete(state, 'mentorCheckpoint');
  }
  if (phaseId === 4) {
    return (
      isPhaseUnlocked(state, 3) &&
      checks.rubric != null &&
      (checks.rubric.autoFailsTriggered?.length === 0)
    );
  }
  return false;
}

export function isToolAccessible(state, toolId) {
  if (isGatesBypassed(state)) return true;

  const normalized = normalizeToolId(toolId);
  const phase = getPhaseForToolId(normalized);
  if (!phase) return false;
  if (!isPhaseUnlocked(state, phase.id)) return false;

  const toolIndex = phase.tools.findIndex((t) => t.id === normalized);
  if (toolIndex <= 0) return true;

  for (let i = 0; i < toolIndex; i += 1) {
    const prior = phase.tools[i];
    if (!prior.optional && !isToolComplete(state, prior.id)) return false;
  }
  return true;
}

function getPhaseForToolId(toolId) {
  const normalized = normalizeToolId(toolId);
  for (const phase of [1, 2, 3, 4].map((id) => getPhase(id))) {
    if (phase.tools.some((t) => t.id === normalized)) return phase;
  }
  return getPhase(1);
}

export function getToolStatus(state, toolId) {
  const normalized = normalizeToolId(toolId);
  if (isToolComplete(state, normalized)) return 'complete';
  if (normalizeToolId(state.activeTool) === normalized) return 'active';
  if (!isToolAccessible(state, normalized)) return 'locked';
  return 'pending';
}

export function getPhaseStatus(state, phaseId) {
  const phase = getPhase(phaseId);
  if (!isPhaseUnlocked(state, phaseId)) return 'locked';
  const allDone = phase.tools.every((t) => t.optional || isToolComplete(state, t.id));
  if (allDone) return 'complete';
  if (state.activePhase === phaseId) return 'active';
  return 'pending';
}

export function getFirstIncompleteToolInPhase(state, phaseId) {
  const phase = getPhase(phaseId);
  const incomplete = phase.tools.find((t) => !t.optional && !isToolComplete(state, t.id));
  return incomplete?.id || getFirstToolInPhase(phaseId);
}

export function getToolBlockers(state, toolId) {
  const id = normalizeToolId(toolId);
  const checks = getIntelChecks(state);
  const blockers = [];

  switch (id) {
    case 'picoBuilder':
    case 'pico':
    case 'gapPivot':
    case 'noveltyAgent':
    case 'pivotExplorer':
    case 'gapIdentifier':
    case 'picoRefiner':
      if (!checks.novelty) blockers.push('Run the novelty check.');
      else if (checks.novelty.status === 'fail') blockers.push('Novelty check failed — pivot recommended.');
      GAP_PARTS.forEach(({ key, label }) => {
        if (!normalizeGapSection(state.gap?.[key]).length) {
          blockers.push(`Run search to generate: ${label}.`);
        }
      });
      blockers.push(...getPicoReviewBlockers(state));
      break;
    case 'feasibilityChecker':
      if (!String(state.pico?.timeframe || '').trim()) blockers.push('Set a follow-up timeframe.');
      if (!checks.feasibility) blockers.push('Run the feasibility check.');
      break;
    case 'mentorCheckpoint':
      if (!state.mentorCheckpoint?.acknowledged) blockers.push('Mark the mentor review checkbox.');
      break;
    case 'rubricGrader':
      if (!checks.rubric || checks.rubric.autoFailsTriggered?.length > 0) {
        blockers.push('Pass the rubric grader without auto-fails.');
      }
      break;
    case 'analysisChecklist':
      if (!(state.analysisChecklist || []).every((item) => item.confirmed)) {
        blockers.push('Confirm all analysis checklist items.');
      }
      break;
    default:
      if (!isToolComplete(state, id)) blockers.push('Complete the required fields for this step.');
      break;
  }

  return blockers;
}
