import { ChevronDown, Loader2, Shuffle, Undo2 } from 'lucide-react';

const INSTRUCTION_PLACEHOLDER =
  'e.g., try a pediatric population, focus on treatment-naive patients, explore an alternative primary outcome, compare a different medication class...';

export function PivotPreviewChrome({
  previewActive,
  uiState,
  customInstruction,
  instructionExpanded,
  instructionRef,
  committing,
  hasRunPriorWork,
  onOpenPivot,
  onShuffle,
  onUndo,
  canUndo = false,
  onCommit,
  onCancel,
  onToggleInstruction,
  onInstructionChange,
  pivotButtonRef
}) {
  const loading = uiState === 'loading' || committing;
  const ready = uiState === 'ready';
  const error = uiState === 'error';
  const shuffleEnabled = (ready || error) && !loading;
  const undoEnabled = canUndo && ready && !loading;
  const acceptEnabled = ready && !loading;

  const stopBubble = (e) => e.stopPropagation();

  if (!previewActive) {
    return (
      <button
        ref={pivotButtonRef}
        type="button"
        className="tnx-pivot-btn"
        onClick={onOpenPivot}
        disabled={!hasRunPriorWork}
        title={hasRunPriorWork ? 'Explore a pivot' : 'Search prior work first'}
        aria-label="Pivot"
      >
        Pivot
      </button>
    );
  }

  return (
    <div className="tnx-pivot-footer-panel w-full">
      <div
        className="tnx-pivot-control-bar"
        role="toolbar"
        aria-label="Pivot preview controls"
        aria-expanded={instructionExpanded}
        title="Add custom pivot instruction"
        onClick={() => !loading && onToggleInstruction()}
      >
        <div className="sr-only" aria-live="polite" aria-atomic="true">
          {loading ? 'Generating pivot variant.' : ''}
        </div>

        <ChevronDown
          size={16}
          className={`tnx-pivot-control-bar__chevron${instructionExpanded ? ' tnx-pivot-control-bar__chevron--expanded' : ''}`}
          aria-hidden
        />

        {loading && (
          <Loader2 size={18} className="tnx-pivot-footer-spinner animate-spin shrink-0" aria-hidden />
        )}

        <button
          type="button"
          className="tnx-pivot-cancel-btn"
          onClick={(e) => {
            stopBubble(e);
            onCancel();
          }}
          disabled={committing}
          aria-label="Cancel preview and discard changes"
        >
          Cancel
        </button>

        <div className="tnx-pivot-control-bar__actions" onClick={stopBubble}>
          <button
            type="button"
            className="tnx-pivot-accept-btn"
            onClick={onCommit}
            disabled={!acceptEnabled}
            aria-label="Accept pivot"
          >
            {committing ? 'Accepting…' : 'Accept'}
          </button>

          <button
            type="button"
            className="tnx-pivot-control-bar__icon-btn"
            onClick={onUndo}
            disabled={!undoEnabled}
            title="Undo last pivot variant"
            aria-label="Undo last pivot variant"
          >
            <Undo2 size={16} />
          </button>

          <button
            type="button"
            className="tnx-pivot-control-bar__icon-btn"
            onClick={onShuffle}
            disabled={!shuffleEnabled}
            title="Generate another variant"
            aria-label="Generate another variant"
          >
            <Shuffle size={16} />
          </button>
        </div>
      </div>

      {instructionExpanded && (
        <div className="tnx-pivot-instruction">
          <textarea
            ref={instructionRef}
            id="pivot-custom-instruction"
            value={customInstruction}
            onChange={(e) => onInstructionChange(e.target.value)}
            placeholder={INSTRUCTION_PLACEHOLDER}
            rows={3}
            aria-describedby="pivot-instruction-hint"
            disabled={loading}
          />
          <p id="pivot-instruction-hint" className="sr-only">
            Optional instruction to guide pivot variant generation. Persists across shuffles.
          </p>
        </div>
      )}

      {error && (
        <p className="tnx-pivot-error" role="alert">
          Pivot generation failed. Try again.
        </p>
      )}
    </div>
  );
}
