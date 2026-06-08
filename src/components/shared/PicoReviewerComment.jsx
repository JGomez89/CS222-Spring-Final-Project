import { AgentBadge } from './AgentBadge.jsx';

export function PicoReviewerComment({ comment, recommendsPivot = false, suggestion, onApplySuggestion }) {
  if (!comment) return null;

  return (
    <div
      className="mt-2 rounded border px-2.5 py-2"
      style={{ borderColor: 'var(--tnx-blue)', background: 'var(--tnx-blue-light)' }}
    >
      <div className="mb-1.5 flex flex-wrap items-center gap-2">
        <AgentBadge size={10} />
        {recommendsPivot && (
          <span
            className="rounded px-1.5 py-0.5 text-[9px] font-medium uppercase tracking-wide"
            style={{ background: 'var(--tnx-warn-bg)', color: 'var(--tnx-warn-text)' }}
          >
            PIVOTING
          </span>
        )}
      </div>
      <p className="text-[10px] leading-relaxed" style={{ color: 'var(--tnx-text-primary)' }}>
        {comment}
      </p>
      {suggestion && onApplySuggestion && (
        <button
          type="button"
          onClick={onApplySuggestion}
          className="mt-2 rounded px-2 py-1 text-[10px] font-medium"
          style={{ background: 'var(--tnx-surface)', color: 'var(--tnx-blue)' }}
        >
          Apply suggestion
        </button>
      )}
    </div>
  );
}
