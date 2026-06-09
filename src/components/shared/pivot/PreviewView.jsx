import { AlertTriangle, ArrowLeft, Check, FilePlus, Loader2 } from 'lucide-react';
import { NoveltyScoreComparison } from './NoveltyScoreComparison.jsx';

export function PreviewView({
  suggestion,
  previewResult,
  committing,
  onCommit,
  onRefineFurther
}) {
  const { papersAdded, gapStatement, dataGapWarning } = previewResult || {};

  return (
    <div className="tnx-pivot-preview space-y-3">
      {suggestion?.rationale && (
        <p className="text-[11px] italic leading-relaxed" style={{ color: 'var(--tnx-text-secondary)' }}>
          {suggestion.rationale}
        </p>
      )}

      <NoveltyScoreComparison previewResult={previewResult} />

      {papersAdded != null && (
        <span
          className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px]"
          style={{ background: 'var(--tnx-neutral-bg)', color: 'var(--tnx-text-secondary)' }}
        >
          <FilePlus size={11} />
          {papersAdded} papers added to gap analysis
        </span>
      )}

      {gapStatement && (
        <p className="text-[11px] italic leading-relaxed" style={{ color: 'var(--tnx-text-secondary)' }}>
          {gapStatement}
        </p>
      )}

      {dataGapWarning && (
        <div
          className="flex items-start gap-2 rounded border px-2.5 py-2 text-[10px] leading-relaxed"
          style={{
            background: 'var(--tnx-warn-bg)',
            color: 'var(--tnx-warn-text)',
            borderColor: 'var(--tnx-warn-border)'
          }}
        >
          <AlertTriangle size={12} className="mt-0.5 shrink-0" />
          <span>
            No papers found on this axis yet. The gap may be real — or the search terms may need
            refinement. You can still commit or refine further.
          </span>
        </div>
      )}

      <div className="flex flex-col gap-1.5">
        <button
          type="button"
          onClick={onCommit}
          disabled={committing}
          aria-busy={committing}
          className="inline-flex w-full items-center justify-center gap-1.5 rounded px-3 py-2 text-[11px] font-medium disabled:cursor-not-allowed disabled:opacity-60"
          style={{ background: 'var(--tnx-teal)', color: '#fff' }}
        >
          {committing ? <Loader2 size={12} className="animate-spin" /> : <Check size={12} />}
          Commit to pivot →
        </button>
        <button
          type="button"
          onClick={onRefineFurther}
          disabled={committing}
          className="inline-flex w-full items-center justify-center gap-1.5 rounded px-3 py-2 text-[11px] font-medium"
          style={{ background: 'transparent', color: 'var(--tnx-text-secondary)' }}
        >
          <ArrowLeft size={12} />
          Refine further
        </button>
      </div>
    </div>
  );
}
