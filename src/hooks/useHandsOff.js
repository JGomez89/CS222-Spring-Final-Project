import axios from 'axios';
import { HANDS_OFF_STEP_ORDER } from '../data/workspaces.js';
import { applyPicoExtractResult } from '../utils/applyPicoExtract.js';

function getSignal(abortController) {
  return abortController?.signal;
}

export async function runHandsOffStep(stepId, state, helpers) {
  const {
    setStudyType,
    updateField,
    updatePico,
    updateTherapeuticArea,
    updateStep3Answer,
    markStepComplete,
    setActiveStep,
    signal
  } = helpers;

  setActiveStep(stepId);
  const config = signal ? { signal } : {};

  switch (stepId) {
    case 1:
      if (!state.studyType) {
        setStudyType('tte');
      }
      markStepComplete(1, 'Hands-off: Study type');
      break;

    case 2: {
      if (!state.rawIdea.trim()) {
        throw new Error('Enter a research idea before starting hands-off mode.');
      }
      const pico = await axios.post(
        '/api/pico/extract',
        {
          studyType: state.studyType || 'tte',
          therapeuticArea: state.therapeuticArea,
          rawIdea: state.rawIdea
        },
        config
      );
      applyPicoExtractResult(pico.data, { updatePico, updateTherapeuticArea });
      markStepComplete(2, 'Hands-off: PICO');
      return { pico: pico.data };
    }

    case 3: {
      const questions = state.designTemplate?.step3Questions || [];
      const answers = {};
      questions.forEach((q, i) => {
        answers[q.id] =
          state.step3Answers[q.id] ||
          [
            'First prescription fill after 365-day washout',
            state.pico?.exposure || 'GLP-1 receptor agonist',
            state.pico?.comparator || 'DPP-4 inhibitor',
            '365 days',
            state.pico?.outcome || 'Major adverse cardiovascular event',
            '365 days follow-up',
            'Age, sex, hypertension, diabetes, CKD stage'
          ][i] ||
          'To be specified';
        updateStep3Answer(q.id, answers[q.id]);
      });
      if (state.step3Inclusion.length < 2) {
        updateField('step3Inclusion', ['Age 18-75', 'Type 2 diabetes diagnosis']);
      }
      if (state.step3Exclusion.length < 2) {
        updateField('step3Exclusion', ['Prior exposure in washout window', 'Pregnancy']);
      }
      if (state.step3PsmCovariates.length < 4) {
        updateField('step3PsmCovariates', [
          'Age',
          'Sex',
          'Hypertension',
          'Diabetes duration',
          'CKD stage',
          'Baseline HbA1c'
        ]);
      }
      markStepComplete(3, 'Hands-off: Cohort builder');
      break;
    }

    case 4: {
      const novelty = await axios.post(
        '/api/novelty/check',
        { pico: state.pico, studyType: state.studyType, therapeuticArea: state.therapeuticArea },
        config
      );
      updateField('priorWork', novelty.data.priorWork || []);
      updateField('gapStatement', novelty.data.gapStatement || '');
      updateField('noveltyFlag', novelty.data.noveltyFlag || 'adjacent');
      updateField('noveltyAcknowledged', true);
      markStepComplete(4, 'Hands-off: Novelty');
      return { novelty: novelty.data };
    }

    case 6: {
      updateField('indexEvent', {
        description: 'Treatment initiation — first prescription fill',
        code: '',
        timeZero: 'Date of first prescription fill after washout'
      });
      updateField('comparatorType', 'active');
      updateField('outcomes', {
        primary: { description: state.pico?.outcome || 'Primary outcome', code: '' },
        secondary: []
      });
      updateField('statisticalMeasure', state.designTemplate?.defaultStatistic || 'Cox HR');
      if (state.designTemplate?.psmRequired) {
        updateField('psmCovariates', [
          { name: 'Age', codeType: 'Demographics' },
          { name: 'Sex', codeType: 'Demographics' },
          { name: 'Hypertension', codeType: 'ICD-10-CM' },
          { name: 'Diabetes', codeType: 'ICD-10-CM' }
        ]);
      }
      markStepComplete(6, 'Hands-off: Methods');
      break;
    }

    case 7: {
      const variables = [
        {
          name: `Exposure: ${state.pico?.exposure || 'Exposure'}`,
          code: '',
          codeSystem: 'RxNorm',
          category: 'exposure'
        },
        {
          name: `Outcome: ${state.pico?.outcome || 'Outcome'}`,
          code: '',
          codeSystem: 'ICD-10-CM',
          category: 'outcome'
        }
      ];
      const meas = await axios.post(
        '/api/measurability/assess',
        { variables, studyType: state.studyType },
        config
      );
      const assessments = (meas.data.assessments || []).map((row) => ({
        ...row,
        proxy: row.capture === 'poor' ? 'Use structured proxy code' : '',
        flaggedAsLimitation: row.capture === 'poor',
        action: row.capture === 'poor' ? 'limitation' : null
      }));
      updateField('measurability', assessments);
      markStepComplete(7, 'Hands-off: Measurability');
      break;
    }

    case 8: {
      const draft = await axios.post(
        '/api/proposal/generate',
        {
          studyType: state.studyType,
          pico: state.pico,
          gapStatement: state.gapStatement,
          priorWork: state.priorWork,
          designTemplate: state.designTemplate,
          indexEvent: state.indexEvent,
          outcomes: state.outcomes,
          psmCovariates: state.psmCovariates,
          measurability: state.measurability,
          limitations: state.measurability
            .filter((r) => r.flaggedAsLimitation)
            .map((r) => r.variable),
          statisticalMeasure: state.statisticalMeasure
        },
        config
      );
      updateField('draft', {
        sections: draft.data.sections || {},
        concerns: Object.fromEntries(
          Object.entries(draft.data.sections || {}).map(([key, section]) => [
            key,
            section.concerns || []
          ])
        )
      });
      markStepComplete(8, 'Hands-off: Draft');
      break;
    }

    case 9: {
      const grade = await axios.post(
        '/api/rubric/grade',
        {
          studyType: state.studyType,
          proposal: { sections: state.draft.sections },
          pico: state.pico,
          designTemplate: state.designTemplate
        },
        config
      );
      updateField('rubricGrades', grade.data.grades || []);
      updateField('rubricSummary', grade.data.summary || {});
      markStepComplete(9, 'Hands-off: Rubric');
      break;
    }

    default:
      break;
  }
}

export function getNextHandsOffStep(currentStep, completedSteps) {
  const startIdx = currentStep
    ? HANDS_OFF_STEP_ORDER.indexOf(currentStep) + 1
    : 0;

  for (let i = startIdx; i < HANDS_OFF_STEP_ORDER.length; i++) {
    const step = HANDS_OFF_STEP_ORDER[i];
    if (!completedSteps.includes(step)) return step;
  }
  return null;
}

export async function runHandsOffFromStep(startStepId, state, helpers) {
  const stepId = startStepId || getNextHandsOffStep(null, state.completedSteps);
  if (!stepId) return null;

  await runHandsOffStep(stepId, state, helpers);
  return stepId;
}
