/** @typedef {import('../types/pivot.ts').PivotPanelState} PivotPanelState */
/** @typedef {import('../types/pivot.ts').PivotAction} PivotAction */

/** @type {PivotPanelState} */
export const initialPivotPanelState = {
  uiState: 'passive',
  suggestion: null,
  textDirection: '',
  previewResult: null,
  conflictMessage: null,
  regenerationCount: 0
};

/** @param {PivotPanelState} state @param {PivotAction} action */
export function pivotReducer(state, action) {
  switch (action.type) {
    case 'OPEN_PIVOT':
      return {
        ...state,
        uiState: 'loading',
        conflictMessage: null,
        previewResult: null
      };

    case 'SUGGESTION_READY':
      return {
        ...state,
        uiState: 'suggestion',
        suggestion: action.payload,
        conflictMessage: null
      };

    case 'SET_DIRECTION':
      return { ...state, textDirection: action.text };

    case 'REGENERATE':
      return {
        ...state,
        uiState: 'loading',
        conflictMessage: null,
        regenerationCount: state.regenerationCount + 1
      };

    case 'PREVIEW':
      return { ...state, uiState: 'previewing' };

    case 'PREVIEW_READY':
      return {
        ...state,
        uiState: 'preview',
        previewResult: action.payload
      };

    case 'REFINE_FURTHER':
      return {
        ...state,
        uiState: 'suggestion',
        previewResult: null
      };

    case 'COMMIT':
      return { ...state, uiState: 'committing' };

    case 'COMMIT_COMPLETE':
      return {
        ...initialPivotPanelState,
        textDirection: ''
      };

    case 'SET_CONFLICT':
      return {
        ...state,
        uiState: 'passive',
        conflictMessage: action.message,
        suggestion: null,
        previewResult: null
      };

    case 'RESET':
      return { ...initialPivotPanelState };

    default:
      return state;
  }
}
