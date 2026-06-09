// Pivot feature v2 type definitions (spec §10.7)
// pinnedAxes is NOT reducer-owned — derived from parent pivotAxes (Option A)

export type PICOAxis = 'P' | 'I' | 'C' | 'O';

export type PivotUIState =
  | 'passive'
  | 'loading'
  | 'suggestion'
  | 'previewing'
  | 'preview'
  | 'committing';

export type VersionEntryTag =
  | 'initial'
  | 'novelty_failure'
  | 'manual_pivot'
  | 'restored';

export interface PICOValues {
  P: string;
  I: string;
  C: string;
  O: string;
}

export interface PivotSuggestion {
  changedAxis: PICOAxis;
  currentValue: string;
  proposedValue: string;
  rationale: string;
  unchangedAxes: PICOAxis[];
  generatedAt: string;
}

export interface NoveltyPreviewResult {
  currentScore: number | null;
  proposedScore: number | null;
  scoreDelta: number | null;
  papersAdded: number;
  gapStatement: string;
  dataGapWarning: boolean;
}

export interface PICOVersionEntry {
  id: string;
  timestamp: string;
  pico: PICOValues;
  noveltyScore: number | null;
  tag: VersionEntryTag;
  saturatedAxes?: PICOAxis[];
}

/** Reducer-owned UI state only — pins live in parent pivotAxes */
export interface PivotPanelState {
  uiState: PivotUIState;
  suggestion: PivotSuggestion | null;
  textDirection: string;
  previewResult: NoveltyPreviewResult | null;
  conflictMessage: string | null;
  regenerationCount: number;
}

export type PivotAction =
  | { type: 'OPEN_PIVOT' }
  | { type: 'SUGGESTION_READY'; payload: PivotSuggestion }
  | { type: 'SET_DIRECTION'; text: string }
  | { type: 'REGENERATE' }
  | { type: 'PREVIEW' }
  | { type: 'PREVIEW_READY'; payload: NoveltyPreviewResult }
  | { type: 'REFINE_FURTHER' }
  | { type: 'COMMIT' }
  | { type: 'COMMIT_COMPLETE' }
  | { type: 'SET_CONFLICT'; message: string | null }
  | { type: 'RESET' };
