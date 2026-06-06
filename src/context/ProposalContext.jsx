import { createContext, useCallback, useContext, useMemo, useReducer } from 'react';
import { getStudyType } from '../data/studyTypes.js';
import { getWorkspaceForStep } from '../data/workspaces.js';
import {
  createVersionSnapshot,
  loadVersionsFromStorage,
  persistVersions
} from '../hooks/useVersioning.js';

const OPTIONAL_STEPS = new Set([5]);

export function createInitialState() {
  return {
    studyType: null,
    therapeuticArea: { primary: '', secondary: '' },
    designTemplate: {},
    rawIdea: '',
    pico: {
      population: '',
      exposure: '',
      comparator: '',
      outcome: '',
      timeframe: ''
    },
    step3Answers: {},
    step3Inclusion: [],
    step3Exclusion: [],
    step3PsmCovariates: [],
    priorWork: [],
    gapStatement: '',
    noveltyFlag: null,
    noveltyAcknowledged: false,
    pivotAxes: {
      population: { pinned: true, value: '' },
      exposure: { pinned: true, value: '' },
      comparator: { pinned: false, value: '' },
      outcome: { pinned: false, value: '' },
      timeframe: { pinned: true, value: '' }
    },
    pivotCandidates: [],
    cohortA: { description: '', codes: [], inclusion: [], exclusion: [] },
    cohortB: { description: '', codes: [], inclusion: [], exclusion: [] },
    comparatorType: null,
    indexEvent: { description: '', code: '', timeZero: '' },
    washoutMonths: null,
    outcomes: { primary: null, secondary: [] },
    statisticalMeasure: null,
    followUp: { startDays: 1, endDays: 365 },
    psmCovariates: [],
    measurability: [],
    limitations: [],
    draft: { sections: {}, concerns: {} },
    rubricGrades: [],
    rubricSummary: {},
    activeStep: 1,
    completedSteps: [],
    versions: loadVersionsFromStorage(),
    activeWorkspace: 'idea',
    aiMode: 'collaborative',
    handsOffRunning: false,
    handsOffPausedAtStep: null,
    collaborativeSectionIndex: {},
  };
}

function reducer(state, action) {
  switch (action.type) {
    case 'SET_STATE':
      return { ...state, ...action.payload };
    case 'RESTORE_SNAPSHOT':
      return {
        ...createInitialState(),
        ...action.payload,
        therapeuticArea: {
          primary: '',
          secondary: '',
          ...action.payload.therapeuticArea
        },
        versions: state.versions
      };
    case 'SET_STUDY_TYPE': {
      const type = getStudyType(action.payload);
      if (!type || type.comingSoon) return state;
      return {
        ...state,
        studyType: type.id,
        designTemplate: type.designTemplate || {}
      };
    }
    case 'SET_ACTIVE_STEP':
      return { ...state, activeStep: action.payload };
    case 'MARK_STEP_COMPLETE': {
      const completed = state.completedSteps.includes(action.payload)
        ? state.completedSteps
        : [...state.completedSteps, action.payload];
      return { ...state, completedSteps: completed };
    }
    case 'UPDATE_FIELD':
      return { ...state, [action.field]: action.value };
    case 'UPDATE_PICO':
      return { ...state, pico: { ...state.pico, ...action.payload } };
    case 'UPDATE_THERAPEUTIC_AREA':
      return {
        ...state,
        therapeuticArea: {
          primary: '',
          secondary: '',
          ...state.therapeuticArea,
          ...action.payload
        }
      };
    case 'UPDATE_STEP3_ANSWER':
      return {
        ...state,
        step3Answers: { ...state.step3Answers, [action.id]: action.value }
      };
    case 'ADD_VERSION': {
      const versions = [action.version, ...state.versions].slice(0, 8);
      const persisted = persistVersions(versions);
      return { ...state, versions: persisted };
    }
    case 'STAR_VERSION': {
      const versions = state.versions.map((v) =>
        v.id === action.id ? { ...v, starred: !v.starred } : v
      );
      const persisted = persistVersions(versions);
      return { ...state, versions: persisted };
    }
    case 'SET_AI_MODE':
      return { ...state, aiMode: action.payload };
    case 'SET_ACTIVE_WORKSPACE':
      return { ...state, activeWorkspace: action.payload };
    case 'SET_COLLABORATIVE_INDEX':
      return {
        ...state,
        collaborativeSectionIndex: {
          ...state.collaborativeSectionIndex,
          [action.stepId]: action.index
        }
      };
    case 'HANDS_OFF_START':
      return {
        ...state,
        aiMode: 'hands-off',
        handsOffRunning: true,
        handsOffPausedAtStep: null
      };
    case 'HANDS_OFF_PAUSE':
      return {
        ...state,
        handsOffRunning: false,
        handsOffPausedAtStep: action.payload
      };
    case 'HANDS_OFF_STOP':
      return {
        ...state,
        aiMode: 'collaborative',
        handsOffRunning: false,
        handsOffPausedAtStep: null
      };
    default:
      return state;
  }
}

function getPrerequisites(stepId) {
  const order = [1, 2, 3, 4, 5, 6, 7, 8, 9];
  return order.filter((id) => id < stepId && !OPTIONAL_STEPS.has(id));
}

function isStepComplete(state, stepId) {
  switch (stepId) {
    case 1:
      return Boolean(state.studyType);
    case 2:
      return (
        Boolean(state.therapeuticArea?.primary?.trim()) &&
        Object.values(state.pico).every((v) => String(v).trim())
      );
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
    case 6: {
      const psmRequired = state.designTemplate?.psmRequired;
      const psmOk = !psmRequired || state.psmCovariates.length >= 4;
      const comparatorOk = !psmRequired || Boolean(state.comparatorType);
      return (
        Boolean(state.indexEvent.description?.trim()) &&
        Boolean(state.outcomes.primary?.description?.trim()) &&
        comparatorOk &&
        psmOk
      );
    }
    case 7:
      return (
        state.measurability.length > 0 &&
        state.measurability
          .filter((row) => row.capture === 'poor')
          .every((row) => row.proxy || row.flaggedAsLimitation)
      );
    case 8:
      return Object.keys(state.draft.sections).length > 0;
    case 9:
      return state.rubricGrades.length > 0;
    default:
      return false;
  }
}

function canAdvanceFromStep(state, stepId) {
  return isStepComplete(state, stepId);
}

function canAccessStep(state, stepId) {
  if (stepId === 1) return true;
  const prereqs = getPrerequisites(stepId);
  return prereqs.every((id) => state.completedSteps.includes(id) || isStepComplete(state, id));
}

const ProposalContext = createContext(null);

export function ProposalProvider({ children }) {
  const [state, dispatch] = useReducer(reducer, undefined, createInitialState);

  const setStudyType = useCallback((id) => {
    dispatch({ type: 'SET_STUDY_TYPE', payload: id });
  }, []);

  const setActiveStep = useCallback((step) => {
    dispatch({ type: 'SET_ACTIVE_STEP', payload: step });
    const ws = getWorkspaceForStep(step);
    dispatch({ type: 'SET_ACTIVE_WORKSPACE', payload: ws.id });
  }, []);

  const markStepComplete = useCallback(
    (step, label) => {
      dispatch({ type: 'MARK_STEP_COMPLETE', payload: step });
      const version = createVersionSnapshot(
        { ...state, completedSteps: [...new Set([...state.completedSteps, step])] },
        label || `Step ${step} complete`
      );
      dispatch({ type: 'ADD_VERSION', version });
    },
    [state]
  );

  const saveVersion = useCallback(
    (label) => {
      const version = createVersionSnapshot(state, label);
      dispatch({ type: 'ADD_VERSION', version });
    },
    [state]
  );

  const revertToVersion = useCallback((id) => {
    const version = state.versions.find((v) => v.id === id);
    if (version?.snapshot) {
      dispatch({ type: 'RESTORE_SNAPSHOT', payload: version.snapshot });
    }
  }, [state.versions]);

  const starVersion = useCallback((id) => {
    dispatch({ type: 'STAR_VERSION', id });
  }, []);

  const updateField = useCallback((field, value) => {
    dispatch({ type: 'UPDATE_FIELD', field, value });
  }, []);

  const updatePico = useCallback((payload) => {
    dispatch({ type: 'UPDATE_PICO', payload });
  }, []);

  const updateTherapeuticArea = useCallback((payload) => {
    dispatch({ type: 'UPDATE_THERAPEUTIC_AREA', payload });
  }, []);

  const updateStep3Answer = useCallback((id, value) => {
    dispatch({ type: 'UPDATE_STEP3_ANSWER', id, value });
  }, []);

  const setAiMode = useCallback((mode) => {
    dispatch({ type: 'SET_AI_MODE', payload: mode });
  }, []);

  const setActiveWorkspace = useCallback((workspaceId) => {
    dispatch({ type: 'SET_ACTIVE_WORKSPACE', payload: workspaceId });
  }, []);

  const setCollaborativeIndex = useCallback((stepId, index) => {
    dispatch({ type: 'SET_COLLABORATIVE_INDEX', stepId, index });
  }, []);

  const startHandsOff = useCallback(() => {
    dispatch({ type: 'HANDS_OFF_START' });
  }, []);

  const pauseHandsOff = useCallback((stepId) => {
    dispatch({ type: 'HANDS_OFF_PAUSE', payload: stepId });
  }, []);

  const stopHandsOff = useCallback(() => {
    dispatch({ type: 'HANDS_OFF_STOP' });
  }, []);

  const getStepStatus = useCallback(
    (stepId) => {
      if (state.activeStep === stepId) return 'active';
      if (state.completedSteps.includes(stepId) || isStepComplete(state, stepId)) return 'complete';
      if (canAccessStep(state, stepId)) return 'available';
      return 'locked';
    },
    [state]
  );

  const value = useMemo(
    () => ({
      state,
      dispatch,
      setStudyType,
      setActiveStep,
      markStepComplete,
      saveVersion,
      revertToVersion,
      starVersion,
      updateField,
      updatePico,
      updateTherapeuticArea,
      updateStep3Answer,
      setAiMode,
      setActiveWorkspace,
      setCollaborativeIndex,
      startHandsOff,
      pauseHandsOff,
      stopHandsOff,
      canAdvance: (step) => canAdvanceFromStep(state, step),
      canAccessStep: (step) => canAccessStep(state, step),
      getStepStatus,
      isStepComplete: (step) => isStepComplete(state, step)
    }),
    [
      state,
      setStudyType,
      setActiveStep,
      markStepComplete,
      saveVersion,
      revertToVersion,
      starVersion,
      updateField,
      updatePico,
      updateTherapeuticArea,
      updateStep3Answer,
      setAiMode,
      setActiveWorkspace,
      setCollaborativeIndex,
      startHandsOff,
      pauseHandsOff,
      stopHandsOff,
      getStepStatus
    ]
  );

  return <ProposalContext.Provider value={value}>{children}</ProposalContext.Provider>;
}

export function useProposal() {
  const context = useContext(ProposalContext);
  if (!context) {
    throw new Error('useProposal must be used within ProposalProvider');
  }
  return context;
}
