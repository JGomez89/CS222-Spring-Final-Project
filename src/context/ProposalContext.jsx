import { createContext, useCallback, useContext, useEffect, useMemo, useReducer } from 'react';
import { getStudyType } from '../data/studyTypes.js';
import { getPhaseForTool, getFirstToolInPhase, normalizeToolId } from '../data/phases.js';
import {
  clearVersionsFromStorage,
  createVersionSnapshot,
  loadVersionsFromStorage,
  persistVersions
} from '../hooks/useVersioning.js';
import { createEmptyGap, normalizeGapFromPayload } from '../utils/gapStatement.js';
import { createInitialProjectIntel } from '../utils/projectIntelHelpers.js';
import { computeAdvancementGate } from '../utils/advancementGate.js';

const STORAGE_KEY = 'trinetx-proposal-state-v1';
const BYPASS_STORAGE_KEY = 'tnx-dev-bypass-gates';

function loadBypassGates() {
  try {
    return localStorage.getItem(BYPASS_STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
}

function loadPersistedState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function createBaseState() {
  return {
    therapeuticArea: { primary: '', secondary: '' },
    studyType: null,
    designTemplate: {},
    rawIdea: '',
    pico: { population: '', exposure: '', comparator: '', outcome: '', timeframe: '' },
    picoWarnings: [],
    pivotAxes: {
      population: { pinned: false, softPinned: false, value: '' },
      exposure: { pinned: false, softPinned: false, value: '' },
      comparator: { pinned: false, softPinned: false, value: '' },
      outcome: { pinned: false, softPinned: false, value: '' }
    },
    pivotCandidates: [],
    pivotBaselinePico: null,
    activeVariantIndex: 0,
    gap: createEmptyGap(),
    gapConfirmed: false,
    picoReview: null,
    picoReviewStale: false,
    templateStudy: null,
    templateSkipped: false,
    indexEvent: { description: '', timeZero: '', washoutMonths: null },
    followUp: { startDays: 1, endDays: 365, censoringConditions: [] },
    confounders: [],
    cohortA: { description: '', inclusion: [], exclusion: [] },
    cohortB: { description: '', inclusion: [], exclusion: [], comparatorType: null },
    mentorCheckpoint: { acknowledged: false, mentorName: '' },
    measurability: [],
    limitations: [],
    draft: { sections: {}, concerns: {} },
    cohortDiagramSpec: {},
    queryStructure: {},
    temporalMap: {},
    analysisChecklist: [],
    activePhase: 1,
    activeTool: 'picoBuilder',
    builderStage: 'idea',
    projectSetupConfirmed: false,
    refinementSessionId: null,
    completedTools: [],
    skippedTools: [],
    versions: [],
    workspaceEpoch: 0,
    rightPanelOpen: false,
    devBypassGates: loadBypassGates() || import.meta.env.VITE_BYPASS_GATES === 'true',
    projectIntel: createInitialProjectIntel()
  };
}

function withAdvancementGate(state) {
  return {
    ...state,
    projectIntel: {
      ...state.projectIntel,
      advancementGate: computeAdvancementGate(state, state.projectIntel)
    }
  };
}

export function createFreshWorkspaceState() {
  return withAdvancementGate(createBaseState());
}

export function createInitialState() {
  const persisted = loadPersistedState();
  const base = {
    ...createBaseState(),
    versions: loadVersionsFromStorage()
  };

  const state = persisted
    ? {
        ...base,
        ...persisted,
        therapeuticArea: { ...base.therapeuticArea, ...persisted.therapeuticArea },
        gap: normalizeGapFromPayload(persisted),
        projectIntel: { ...createInitialProjectIntel(), ...persisted.projectIntel },
        versions: loadVersionsFromStorage(),
        devBypassGates: persisted.devBypassGates ?? base.devBypassGates,
        builderStage: persisted.builderStage ?? base.builderStage,
        activeTool: normalizeToolId(persisted.activeTool || base.activeTool)
      }
    : base;

  return withAdvancementGate(state);
}

function reducer(state, action) {
  switch (action.type) {
    case 'SET_STATE':
      return { ...state, ...action.payload };
    case 'RESET_WORKSPACE':
      return {
        ...createFreshWorkspaceState(),
        workspaceEpoch: (state.workspaceEpoch || 0) + 1
      };
    case 'RESTORE_SNAPSHOT':
      return withAdvancementGate({
        ...createBaseState(),
        ...action.payload,
        therapeuticArea: { primary: '', secondary: '', ...action.payload.therapeuticArea },
        gap: normalizeGapFromPayload(action.payload),
        projectIntel: action.payload.projectIntel || createInitialProjectIntel(),
        versions: state.versions
      });
    case 'SET_STUDY_TYPE': {
      const type = getStudyType(action.payload);
      if (!type) return state;
      const next = {
        ...state,
        studyType: type.id,
        designTemplate: type.designTemplate || {},
        analysisChecklist: (type.designTemplate?.analysisChecklist || []).map((item) => ({
          ...item,
          confirmed: false
        }))
      };
      if (action.resetIntel) {
        next.projectIntel = {
          ...state.projectIntel,
          lastFieldChange: Date.now(),
          summary: state.projectIntel.summary ? { ...state.projectIntel.summary, isStale: true } : null,
          checks: {
            ...state.projectIntel.checks,
            coherency: null,
            designReadiness: null
          }
        };
      } else {
        next.projectIntel = {
          ...state.projectIntel,
          lastFieldChange: Date.now()
        };
      }
      return next;
    }
    case 'SET_ACTIVE_TOOL': {
      const normalized = normalizeToolId(action.payload);
      const phase = getPhaseForTool(normalized);
      return {
        ...state,
        activeTool: normalized,
        activePhase: phase?.id || state.activePhase
      };
    }
    case 'SET_ACTIVE_PHASE':
      return {
        ...state,
        activePhase: action.payload,
        activeTool: getFirstToolInPhase(action.payload)
      };
    case 'SET_DEV_BYPASS_GATES': {
      try {
        localStorage.setItem(BYPASS_STORAGE_KEY, action.payload ? 'true' : 'false');
      } catch {
        /* ignore quota errors */
      }
      const next = { ...state, devBypassGates: action.payload };
      return {
        ...next,
        projectIntel: {
          ...next.projectIntel,
          advancementGate: computeAdvancementGate(next, next.projectIntel)
        }
      };
    }
    case 'UPDATE_FIELD':
      return { ...state, [action.field]: action.value };
    case 'UPDATE_GAP':
      return { ...state, gap: { ...state.gap, ...action.payload } };
    case 'UPDATE_PICO':
      return {
        ...state,
        pico: { ...state.pico, ...action.payload },
        projectIntel: {
          ...state.projectIntel,
          lastFieldChange: Date.now(),
          summary: state.projectIntel.summary
            ? { ...state.projectIntel.summary, isStale: true }
            : null
        }
      };
    case 'SET_PICO_FIELD':
      return {
        ...state,
        pico: { ...state.pico, [action.field]: action.value },
        projectIntel: {
          ...state.projectIntel,
          lastFieldChange: Date.now(),
          summary: state.projectIntel.summary
            ? { ...state.projectIntel.summary, isStale: true }
            : null
        }
      };
    case 'UPDATE_THERAPEUTIC_AREA':
      return {
        ...state,
        therapeuticArea: { ...state.therapeuticArea, ...action.payload },
        projectIntel: { ...state.projectIntel, lastFieldChange: Date.now() }
      };
    case 'SET_PROJECT_INTEL': {
      const merged = {
        ...state.projectIntel,
        ...action.payload,
        checks: {
          ...state.projectIntel.checks,
          ...(action.payload.checks || {})
        }
      };
      merged.advancementGate = computeAdvancementGate(state, merged);
      return { ...state, projectIntel: merged };
    }
    case 'SET_TRINETX_PATIENT_N': {
      const n = action.payload;
      const feasibility = state.projectIntel.checks.feasibility;
      if (!feasibility?.layers) {
        return {
          ...state,
          projectIntel: { ...state.projectIntel, trinetxPatientN: n }
        };
      }
      const trinetxPrompt = {
        ...feasibility.layers.trinetxPrompt,
        status: n > 0 ? 'entered' : 'pending',
        patientN: n > 0 ? n : undefined,
        nSufficiencyVerdict: n > 1000 ? 'sufficient' : n >= 200 ? 'borderline' : n > 0 ? 'insufficient' : undefined
      };
      const check = {
        ...feasibility,
        layers: { ...feasibility.layers, trinetxPrompt }
      };
      const projectIntel = {
        ...state.projectIntel,
        trinetxPatientN: n,
        checks: { ...state.projectIntel.checks, feasibility: check }
      };
      projectIntel.advancementGate = computeAdvancementGate(state, projectIntel);
      return { ...state, projectIntel };
    }
    case 'SKIP_TOOL':
      return {
        ...state,
        skippedTools: state.skippedTools.includes(action.payload)
          ? state.skippedTools
          : [...state.skippedTools, action.payload]
      };
    case 'MARK_TOOL_COMPLETE': {
      const completed = state.completedTools.includes(action.payload)
        ? state.completedTools
        : [...state.completedTools, action.payload];
      return { ...state, completedTools: completed };
    }
    case 'ADD_VERSION': {
      const versions = persistVersions([action.version, ...state.versions].slice(0, 8));
      return { ...state, versions };
    }
    case 'TOGGLE_VERSION_STAR': {
      const versions = persistVersions(
        state.versions.map((v) =>
          v.id === action.payload ? { ...v, starred: !v.starred } : v
        )
      );
      return { ...state, versions };
    }
    case 'DISMISS_CONCERN': {
      const sectionKey = action.sectionKey;
      const concerns = state.draft.concerns[sectionKey] || [];
      return {
        ...state,
        draft: {
          ...state.draft,
          concerns: {
            ...state.draft.concerns,
            [sectionKey]: concerns.map((c, i) =>
              i === action.index ? { ...c, dismissed: true } : c
            )
          }
        }
      };
    }
    default:
      return state;
  }
}

const ProposalContext = createContext(null);

export function ProposalProvider({ children }) {
  const [state, dispatch] = useReducer(reducer, undefined, createInitialState);

  useEffect(() => {
    const { versions, ...toSave } = state;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(toSave));
    } catch {
      /* ignore quota errors */
    }
  }, [state]);

  const setActiveTool = useCallback((toolId) => {
    dispatch({ type: 'SET_ACTIVE_TOOL', payload: toolId });
  }, []);

  const setActivePhase = useCallback((phaseId) => {
    dispatch({ type: 'SET_ACTIVE_PHASE', payload: phaseId });
  }, []);

  const setDevBypassGates = useCallback((enabled) => {
    dispatch({ type: 'SET_DEV_BYPASS_GATES', payload: enabled });
  }, []);

  const updateField = useCallback((field, value) => {
    dispatch({ type: 'UPDATE_FIELD', field, value });
  }, []);

  const updateGap = useCallback((payload) => {
    dispatch({ type: 'UPDATE_GAP', payload });
  }, []);

  const updatePico = useCallback((payload) => {
    dispatch({ type: 'UPDATE_PICO', payload });
  }, []);

  const setPicoField = useCallback((field, value) => {
    dispatch({ type: 'SET_PICO_FIELD', field, value });
  }, []);

  const updateTherapeuticArea = useCallback((payload) => {
    dispatch({ type: 'UPDATE_THERAPEUTIC_AREA', payload });
  }, []);

  const setStudyType = useCallback((id, options = {}) => {
    dispatch({ type: 'SET_STUDY_TYPE', payload: id, resetIntel: options.resetIntel });
  }, []);

  const setProjectIntel = useCallback((payload) => {
    dispatch({ type: 'SET_PROJECT_INTEL', payload });
  }, []);

  const setTrinetxPatientN = useCallback((n) => {
    dispatch({ type: 'SET_TRINETX_PATIENT_N', payload: n });
  }, []);

  const skipTool = useCallback((toolId) => {
    dispatch({ type: 'SKIP_TOOL', payload: toolId });
  }, []);

  const saveVersion = useCallback((label) => {
    const version = createVersionSnapshot(state, label);
    dispatch({ type: 'ADD_VERSION', version });
    return version;
  }, [state]);

  const restoreVersion = useCallback((snapshot) => {
    dispatch({ type: 'RESTORE_SNAPSHOT', payload: snapshot });
  }, []);

  const toggleVersionStar = useCallback((id) => {
    dispatch({ type: 'TOGGLE_VERSION_STAR', payload: id });
  }, []);

  const dismissConcern = useCallback((sectionKey, index) => {
    dispatch({ type: 'DISMISS_CONCERN', sectionKey, index });
  }, []);

  const clearWorkspace = useCallback(() => {
    try {
      localStorage.removeItem(STORAGE_KEY);
      clearVersionsFromStorage();
    } catch {
      /* ignore quota errors */
    }
    dispatch({ type: 'RESET_WORKSPACE' });
  }, []);

  const value = useMemo(
    () => ({
      state,
      dispatch,
      setActiveTool,
      setActivePhase,
      setDevBypassGates,
      updateField,
      updateGap,
      updatePico,
      setPicoField,
      updateTherapeuticArea,
      setStudyType,
      setProjectIntel,
      setTrinetxPatientN,
      skipTool,
      saveVersion,
      restoreVersion,
      toggleVersionStar,
      dismissConcern,
      clearWorkspace
    }),
    [
      state,
      setActiveTool,
      setActivePhase,
      setDevBypassGates,
      updateField,
      updateGap,
      updatePico,
      setPicoField,
      updateTherapeuticArea,
      setStudyType,
      setProjectIntel,
      setTrinetxPatientN,
      skipTool,
      saveVersion,
      restoreVersion,
      toggleVersionStar,
      dismissConcern,
      clearWorkspace
    ]
  );

  return <ProposalContext.Provider value={value}>{children}</ProposalContext.Provider>;
}

export function useProposal() {
  const ctx = useContext(ProposalContext);
  if (!ctx) throw new Error('useProposal must be used within ProposalProvider');
  return ctx;
}
