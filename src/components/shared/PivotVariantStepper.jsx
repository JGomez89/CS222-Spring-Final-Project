import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import { ChevronDown, History, Loader2, Shuffle } from 'lucide-react';
import { MorphPanel } from './RevealSection.jsx';
import { pivotReducer, initialPivotPanelState } from '../../utils/pivotReducer.js';
import { allAxesPinned } from '../../utils/pivotAdapters.js';
import { SessionAnchorBar } from './pivot/SessionAnchorBar.jsx';
import { PassiveView } from './pivot/PassiveView.jsx';
import { LoadingView } from './pivot/LoadingView.jsx';
import { PICOAxisGrid } from './pivot/PICOAxisGrid.jsx';
import { ConflictBanner } from './pivot/ConflictBanner.jsx';
import { AllPinnedWarning } from './pivot/AllPinnedWarning.jsx';
import { ActionRow } from './pivot/ActionRow.jsx';
import { PreviewView } from './pivot/PreviewView.jsx';
import { VersionLogDrawer } from './pivot/VersionLogDrawer.jsx';

const STATUS_BADGES = {
  passive: { label: 'Available', bg: 'var(--tnx-neutral-bg)', color: 'var(--tnx-text-muted)' },
  loading: { label: 'Generating…', bg: 'var(--tnx-warn-bg)', color: 'var(--tnx-warn-text)' },
  suggestion: { label: 'Suggested', bg: 'var(--tnx-warn-bg)', color: 'var(--tnx-warn-text)' },
  previewing: { label: 'Previewing…', bg: 'var(--tnx-warn-bg)', color: 'var(--tnx-warn-text)' },
  preview: { label: 'Preview ready', bg: 'var(--tnx-teal-light)', color: 'var(--tnx-teal)' },
  committing: { label: 'Committing…', bg: 'var(--tnx-teal-light)', color: 'var(--tnx-teal)' }
};

export function PivotVariantStepper({
  currentPico,
  noveltyVerdict = 'pass',
  saturatedAxes = [],
  studyTypeLabel = '',
  therapeuticAreaLabel = '',
  currentNoveltyScore = null,
  versionLog = [],
  pivotAxes = null,
  previewMode = false,
  hasRunPriorWork = false,
  onTogglePivotAxis,
  onGenerate,
  onPreview,
  onCommit,
  onRestore,
  onDiscardPreview,
  onRefineFurther,
  autoExpandNonce = 0
}) {
  const [expanded, setExpanded] = useState(false);
  const [versionLogOpen, setVersionLogOpen] = useState(false);
  const [panelState, dispatch] = useReducer(pivotReducer, initialPivotPanelState);
  const autoTriggeredRef = useRef(false);
  const generatingRef = useRef(false);

  const { uiState, suggestion, textDirection, previewResult, conflictMessage } = panelState;
  const allPinned = allAxesPinned(pivotAxes);
  const showPassive = uiState === 'passive' && expanded;
  const panelActive = uiState !== 'passive';
  const badge = STATUS_BADGES[uiState] || STATUS_BADGES.passive;

  useEffect(() => {
    if (autoExpandNonce > 0) setExpanded(true);
  }, [autoExpandNonce]);

  useEffect(() => {
    if (noveltyVerdict !== 'fail') {
      autoTriggeredRef.current = false;
    }
  }, [noveltyVerdict]);

  useEffect(() => {
    if (
      noveltyVerdict === 'fail' &&
      hasRunPriorWork &&
      !autoTriggeredRef.current &&
      panelState.uiState === 'passive'
    ) {
      autoTriggeredRef.current = true;
      setExpanded(true);
      dispatch({ type: 'OPEN_PIVOT' });
    }
  }, [noveltyVerdict, hasRunPriorWork, panelState.uiState]);

  const runGenerate = useCallback(async () => {
    if (generatingRef.current || !onGenerate) return;
    generatingRef.current = true;
    try {
      const result = await onGenerate(textDirection);
      if (result?.conflictMessage) {
        dispatch({ type: 'SET_CONFLICT', message: result.conflictMessage });
      } else if (result?.suggestion) {
        dispatch({ type: 'SUGGESTION_READY', payload: result.suggestion });
      } else {
        dispatch({ type: 'SET_CONFLICT', message: 'Could not generate a pivot suggestion. Try unpinning an axis or adding direction.' });
      }
    } finally {
      generatingRef.current = false;
    }
  }, [onGenerate, textDirection]);

  useEffect(() => {
    if (uiState === 'loading' && expanded) {
      runGenerate();
    }
  }, [uiState, expanded, runGenerate]);

  const handleExplore = () => {
    setExpanded(true);
    dispatch({ type: 'OPEN_PIVOT' });
  };

  const handleRegenerate = () => {
    dispatch({ type: 'REGENERATE' });
  };

  const handlePreview = async () => {
    if (!suggestion || !onPreview) return;
    dispatch({ type: 'PREVIEW' });
    try {
      const result = await onPreview(suggestion);
      dispatch({ type: 'PREVIEW_READY', payload: result });
    } catch {
      dispatch({ type: 'REFINE_FURTHER' });
    }
  };

  const handleCommit = async () => {
    if (!suggestion || !onCommit) return;
    try {
      const committed = await onCommit(suggestion);
      if (committed) {
        dispatch({ type: 'COMMIT_COMPLETE' });
        setExpanded(false);
      }
    } catch {
      // stay in preview — workspace surfaces errors
    }
  };

  const handleRefineFurther = () => {
    dispatch({ type: 'REFINE_FURTHER' });
    onRefineFurther?.();
    onDiscardPreview?.();
  };

  const handleRestore = async (entry) => {
    setVersionLogOpen(false);
    await onRestore?.(entry);
    dispatch({ type: 'RESET' });
    setExpanded(false);
  };

  const toggleExpanded = () => {
    setExpanded((open) => !open);
  };

  return (
    <div
      className={`tnx-pivot-panel mb-3 overflow-hidden rounded border ${noveltyVerdict === 'pass' && uiState === 'passive' ? 'tnx-pivot-panel--passive' : ''}`}
      style={{ borderColor: 'var(--tnx-yellow)', background: 'var(--tnx-yellow-light)' }}
    >
      <div className="flex items-center">
        <button
          type="button"
          onClick={toggleExpanded}
          aria-expanded={expanded}
          className="tnx-pivot-panel__header flex flex-1 items-center justify-between gap-2 border-0 px-3 py-2.5 text-left"
          style={{ background: 'transparent' }}
        >
          <span className="flex items-center gap-2">
            <Shuffle size={14} style={{ color: 'var(--tnx-yellow-dark)' }} />
            <span className="text-[12px] font-medium" style={{ color: 'var(--tnx-text-primary)' }}>
              Pivot
            </span>
            {previewMode && (
              <span
                className="rounded px-1.5 py-0.5 text-[9px] font-medium uppercase tracking-wide"
                style={{ background: 'var(--tnx-yellow)', color: 'var(--tnx-yellow-text)' }}
              >
                Previewing variant
              </span>
            )}
            {expanded && (
              <span
                className="rounded px-1.5 py-0.5 text-[9px] font-medium uppercase tracking-wide"
                style={{ background: badge.bg, color: badge.color }}
              >
                {badge.label}
              </span>
            )}
          </span>
          <ChevronDown
            size={16}
            className="shrink-0 transition-transform duration-300"
            style={{
              color: 'var(--tnx-text-muted)',
              transform: expanded ? 'rotate(180deg)' : 'rotate(0deg)'
            }}
          />
        </button>
        <button
          type="button"
          onClick={() => setVersionLogOpen((v) => !v)}
          className="mr-2 rounded p-1"
          aria-label="Open PICO version history"
          title="PICO version history"
        >
          <History size={14} style={{ color: 'var(--tnx-text-muted)' }} />
        </button>
      </div>

      <MorphPanel show={expanded}>
        <div className="tnx-pivot-panel__body" style={{ borderTop: '1px solid var(--tnx-yellow)' }}>
          {panelActive && (
            <SessionAnchorBar
              studyTypeLabel={studyTypeLabel}
              therapeuticAreaLabel={therapeuticAreaLabel}
            />
          )}

          {showPassive && <PassiveView onExplore={handleExplore} />}

          {uiState === 'loading' && <LoadingView />}

          {conflictMessage && !suggestion && uiState !== 'loading' && (
            <div className="px-3 py-3">
              <ConflictBanner message={conflictMessage} />
              <button
                type="button"
                onClick={handleRegenerate}
                className="mt-2 text-[11px] font-medium underline-offset-2 hover:underline"
                style={{ color: 'var(--tnx-teal)' }}
              >
                Try again →
              </button>
            </div>
          )}

          {(uiState === 'suggestion' || uiState === 'previewing') && suggestion && (
            <div className="px-3 py-3">
              <PICOAxisGrid
                currentPico={currentPico}
                suggestion={suggestion}
                pivotAxes={pivotAxes}
                saturatedAxes={saturatedAxes}
                onTogglePin={onTogglePivotAxis}
                ariaBusy={uiState === 'previewing'}
              />

              {uiState === 'previewing' && (
                <p className="mt-2 text-center text-[10px]" style={{ color: 'var(--tnx-text-muted)' }}>
                  Pulling papers on new axis…
                </p>
              )}

              {suggestion.rationale && uiState === 'suggestion' && (
                <p className="mt-2 text-[11px] italic leading-relaxed" style={{ color: 'var(--tnx-text-secondary)' }}>
                  {suggestion.rationale}
                </p>
              )}

              <ConflictBanner message={conflictMessage} />

              <input
                type="text"
                value={textDirection}
                onChange={(e) => dispatch({ type: 'SET_DIRECTION', text: e.target.value })}
                placeholder="Any direction? e.g. 'focus on older patients'"
                className="mt-2 w-full rounded border px-2.5 py-2 text-[11px]"
                style={{
                  borderColor: 'var(--tnx-yellow)',
                  background: 'var(--tnx-surface)',
                  color: 'var(--tnx-text-primary)'
                }}
              />

              {allPinned ? (
                <AllPinnedWarning />
              ) : (
                <ActionRow
                  onRegenerate={handleRegenerate}
                  onPreview={handlePreview}
                  allPinned={allPinned}
                  loading={uiState === 'loading'}
                  previewing={uiState === 'previewing'}
                />
              )}
            </div>
          )}

          {uiState === 'preview' && previewResult && (
            <div className="px-3 py-3">
              <PreviewView
                suggestion={suggestion}
                previewResult={previewResult}
                committing={uiState === 'committing'}
                onCommit={handleCommit}
                onRefineFurther={handleRefineFurther}
              />
            </div>
          )}

          {uiState === 'committing' && (
            <div className="flex items-center justify-center gap-2 px-3 py-6">
              <Loader2 size={16} className="animate-spin" style={{ color: 'var(--tnx-teal)' }} />
              <span className="text-[11px]" style={{ color: 'var(--tnx-text-secondary)' }}>
                Committing pivot and re-running novelty check…
              </span>
            </div>
          )}

          <VersionLogDrawer
            open={versionLogOpen}
            versionLog={versionLog}
            onClose={() => setVersionLogOpen(false)}
            onRestore={handleRestore}
          />
        </div>
      </MorphPanel>
    </div>
  );
}
