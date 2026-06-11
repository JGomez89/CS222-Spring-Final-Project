import { isGatesBypassed } from './devBypass.js';

export function computeAdvancementGate(state, projectIntel) {
  const phase = state.activePhase || 1;
  const targetPhase = Math.min(phase + 1, 4);

  if (isGatesBypassed(state)) {
    return { canAdvance: phase < 4, targetPhase, blockedBy: [], warnings: [] };
  }

  const checks = projectIntel?.checks || {};
  const blockedBy = [];
  const warnings = [];

  if (checks.coherency?.status === 'fail') {
    blockedBy.push({
      checkId: 'coherency',
      message: 'PICO components are not coherent for the selected study design.',
      action: 'Fix the flagged coherency criteria before advancing.'
    });
  }

  if (checks.specificity?.status === 'warn') {
    warnings.push({
      checkId: 'specificity',
      message: 'One PICO component lacks specificity — review suggestions before advancing.'
    });
  }
  if (checks.specificity?.status === 'fail') {
    warnings.push({
      checkId: 'specificity',
      message: 'Multiple PICO components are too vague to build a TriNetX query — refine before advancing.'
    });
  }
  if (checks.temporalSpecificity?.status === 'warn') {
    warnings.push({
      checkId: 'temporal-specificity',
      message: 'One temporal definition is vague or absent — clarify index, washout, or follow-up.'
    });
  }
  if (checks.temporalSpecificity?.status === 'fail') {
    warnings.push({
      checkId: 'temporal-specificity',
      message: 'Multiple temporal definitions need numeric anchors or censoring rules.'
    });
  }

  if (checks.novelty?.status === 'warn') {
    warnings.push({ checkId: 'novelty', message: 'Several closely matching papers found — narrow your gap.' });
  }
  if (checks.novelty?.status === 'fail') {
    warnings.push({ checkId: 'novelty', message: 'Topic appears saturated — consider pivoting.' });
  }
  if (checks.feasibility?.status === 'warn' || checks.feasibility?.status === 'fail') {
    warnings.push({ checkId: 'feasibility', message: 'Feasibility concerns detected — verify in TriNetX.' });
  }

  if (phase === 2 && !state.mentorCheckpoint?.acknowledged) {
    blockedBy.push({
      checkId: 'mentor',
      message: 'Mentor checkpoint not acknowledged.',
      action: 'Complete the mentor review checkpoint.'
    });
  }
  if (phase === 2 && checks.designReadiness?.status === 'incomplete') {
    warnings.push({ checkId: 'design-readiness', message: 'Design readiness checklist incomplete.' });
  }

  if (phase === 3) {
    (checks.rubric?.autoFails || []).forEach((id) => {
      blockedBy.push({
        checkId: `rubric-${id}`,
        criterionId: id,
        message: `Rubric auto-fail on ${id}.`,
        action: 'Revise proposal or return to Phase 2.'
      });
    });
    if ((checks.rubric?.wordCount?.methodsFraction ?? 0) > 0.5) {
      warnings.push({ checkId: 'rubric-E2', message: 'Methods section exceeds 50% of proposal length.' });
    }
    if (checks.rubric && checks.rubric.advancement !== true && (checks.rubric.autoFails || []).length === 0) {
      warnings.push({
        checkId: 'rubric-threshold',
        message: 'Rubric score below pass threshold — review failed criteria before advancing.'
      });
    }
  }

  return { canAdvance: blockedBy.length === 0 && phase < 4, targetPhase, blockedBy, warnings };
}
