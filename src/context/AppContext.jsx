import { createContext, useContext, useReducer, useRef } from 'react';

const initialState = {
  currentScreen: 'idea',
  ideaInput: '',
  studyType: 'tte',
  therapeuticArea: {
    primary: '',
    secondary: ''
  },
  pico: {
    population: '',
    intervention: '',
    comparator: '',
    outcome: ''
  },
  picoConfirmed: false,
  keywords: {
    clinical: [],
    methodological: [],
    mechanistic: [],
    userGenerated: [],
    lastUpdated: null,
    source: 'extracted'
  },
  keywordStatus: 'idle',
  keywordError: null,
  keywordEditMode: false,
  novelty: {
    gapStatement: '',
    whatIsKnown: '',
    whatIsMissing: '',
    supportingPmids: [],
    filteredPapers: [],
    saturationFlag: false,
    noveltyScore: null,
    keywordAnalysis: null,
    status: 'idle'
  },
  pipeline: {
    status: 'idle',   // 'idle' | 'preparing' | 'awaiting-confirm' | 'generating' | 'done' | 'error'
    corpusId: null,
    proposedDesignSpec: null,
    confirmedDesignSpec: null,
    autoFailPreview: null,
    activePass: -1,
    cag: null,
    sections: {},
    ledger: null,
    autofail: null,
    structuralRubric: null
  },
  domainNarrative: null,
  proposalText: '',
  proposalStatus: 'idle',
  wordCount: {
    total: 0,
    methods: 0,
    methodsFraction: 0
  },
  gradeResult: null,
  gradeStatus: 'idle',
  sentenceBank: [],
  revisionPlan: [],
  iterationCount: 0,
  autopilot: {
    active: false,
    paused: false,
    phase: null   // 'idea' | 'idea-validate' | 'studio-prepare' | 'studio-intel' | 'studio-generate' | 'studio-grade' | 'studio-loop' | null
  }
};

function appReducer(state, action) {
  switch (action.type) {
    case 'SET_SCREEN':
      return { ...state, currentScreen: action.payload };
    case 'SET_IDEA_INPUT':
      return { ...state, ideaInput: action.payload };
    case 'SET_PICO':
      return { ...state, pico: { ...state.pico, ...action.payload } };
    case 'SET_THERAPEUTIC_AREA':
      return {
        ...state,
        therapeuticArea: { ...state.therapeuticArea, ...action.payload }
      };
    case 'SET_PICO_CONFIRMED':
      return { ...state, picoConfirmed: action.payload };
    case 'SET_KEYWORDS':
      return {
        ...state,
        keywords: {
          ...state.keywords,
          ...action.payload,
          lastUpdated: Date.now(),
          source: action.payload.source || state.keywords.source || 'extracted'
        },
        keywordStatus: 'done',
        keywordEditMode: false,
        keywordError: null
      };
    case 'SET_KEYWORD_STATUS':
      return {
        ...state,
        keywordStatus: action.payload.status,
        keywordError: action.payload.error ?? null
      };
    case 'SET_KEYWORD_EDIT_MODE':
      return { ...state, keywordEditMode: action.payload };
    case 'SET_NOVELTY':
      return { ...state, novelty: { ...state.novelty, ...action.payload } };
    case 'SET_PROPOSAL_TEXT':
      return { ...state, proposalText: action.payload };
    case 'SET_PROPOSAL_STATUS':
      return { ...state, proposalStatus: action.payload };
    case 'SET_GRADE':
      return {
        ...state,
        gradeResult: action.payload.gradeResult,
        sentenceBank: action.payload.sentenceBank || [],
        wordCount: action.payload.wordCount || state.wordCount,
        gradeStatus: action.payload.gradeStatus || 'done'
      };
    case 'SET_GRADE_STATUS':
      return { ...state, gradeStatus: action.payload };
    case 'SET_REVISION_PLAN':
      return { ...state, revisionPlan: action.payload };
    case 'INCREMENT_ITERATION':
      return { ...state, iterationCount: state.iterationCount + 1 };
    case 'RESET_REVISION_PLAN':
      return { ...state, revisionPlan: [] };
    case 'SET_AUTOPILOT':
      return { ...state, autopilot: { ...state.autopilot, ...action.payload } };
    case 'SET_PIPELINE':
      return { ...state, pipeline: { ...state.pipeline, ...action.payload } };
    case 'SET_PIPELINE_PREP':
      return {
        ...state,
        pipeline: {
          ...state.pipeline,
          status: 'awaiting-confirm',
          corpusId: action.payload.corpusId,
          ledger: action.payload.ledger,
          proposedDesignSpec: action.payload.proposedDesignSpec,
          confirmedDesignSpec: null,
          autoFailPreview: action.payload.autoFailPreview,
          activePass: -1,
          cag: null,
          sections: {},
          structuralRubric: null,
          autofail: null
        }
      };
    case 'SET_PIPELINE_EVENT': {
      const ev = action.payload;
      switch (ev.type) {
        case 'pass-start':
          return { ...state, pipeline: { ...state.pipeline, activePass: ev.pass } };
        case 'cag':
          return { ...state, pipeline: { ...state.pipeline, cag: ev.cag } };
        case 'ledger':
          return { ...state, pipeline: { ...state.pipeline, ledger: ev.ledger } };
        case 'autofail':
          return { ...state, pipeline: { ...state.pipeline, autofail: { blockers: ev.blockers, ambers: ev.ambers } } };
        case 'section-done':
          return {
            ...state,
            pipeline: {
              ...state.pipeline,
              sections: { ...state.pipeline.sections, [ev.section]: ev.text }
            }
          };
        case 'done':
          return {
            ...state,
            proposalText: ev.proposalText,
            proposalStatus: 'done',
            pipeline: {
              ...state.pipeline,
              status: 'done',
              sections: ev.sections || state.pipeline.sections,
              structuralRubric: ev.structuralRubric || null,
              autofail: ev.autofail || state.pipeline.autofail,
              activePass: -1
            }
          };
        case 'error':
          return { ...state, pipeline: { ...state.pipeline, status: 'error' }, proposalStatus: 'error' };
        default:
          return state;
      }
    }
    default:
      return state;
  }
}

const AppContext = createContext(null);

export function AppProvider({ children }) {
  const [state, dispatch] = useReducer(appReducer, initialState);
  // Mutable ref for autopilot callbacks — written by StudioScreen, read by useAutopilot.
  // Using a ref (not state) so registration doesn't cause re-renders.
  const autopilotCallbacksRef = useRef({ onConfirm: null, onGrade: null });
  return (
    <AppContext.Provider value={{ state, dispatch, autopilotCallbacksRef }}>
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used within AppProvider');
  return ctx;
}

/**
 * Access the autopilot callbacks ref directly — for StudioScreen registration
 * and useAutopilot reads. Does not trigger re-renders on write.
 */
export function useAutopilotCallbacksRef() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useAutopilotCallbacksRef must be used within AppProvider');
  return ctx.autopilotCallbacksRef;
}
