import { useEffect, useState } from 'react';
import { Pin } from 'lucide-react';
import { getPicoRequirements, getFieldRequirementLabel } from '../../utils/picoRequirements.js';
import { getFieldReview } from '../../utils/picoReview.js';

function reviewBorderColor(status, isPivot, softPinned, previewChanged) {
  if (previewChanged) return 'var(--tnx-yellow)';
  if (status === 'block') return 'var(--tnx-danger-text)';
  if (status === 'warn') return 'var(--tnx-warn-border)';
  if (softPinned) return 'var(--tnx-warn-border)';
  if (isPivot) return 'var(--tnx-blue)';
  return 'var(--tnx-border)';
}

function reviewBackground(status, isPivot, softPinned, previewChanged) {
  if (previewChanged) return 'var(--tnx-yellow-light)';
  if (status === 'block') return 'var(--tnx-warn-bg)';
  if (status === 'warn') return 'var(--tnx-warn-bg)';
  if (softPinned) return 'var(--tnx-surface)';
  if (isPivot) return 'var(--tnx-blue-light)';
  return 'var(--tnx-surface)';
}

export function PicoReviewTile({
  fieldKey,
  label,
  badge,
  value,
  review,
  studyTypeId,
  isPivot,
  softPinned = false,
  optionalEmpty,
  previewMode = false,
  fieldChanged = false,
  onTogglePivot,
  onSave
}) {
  const fieldReview = review ? getFieldReview(review, fieldKey) : { status: 'ok', comment: '', recommendsPivot: false, suggestion: '' };
  const { status } = fieldReview;
  const isEditable = !previewMode && status === 'block';
  const showPivotControls = !previewMode;
  const requirement = studyTypeId ? getPicoRequirements(studyTypeId)[fieldKey] : null;
  const requirementLabel = studyTypeId ? getFieldRequirementLabel(fieldKey, studyTypeId) : null;

  const [draft, setDraft] = useState(value || '');

  useEffect(() => {
    setDraft(value || '');
  }, [value]);

  const handleSave = () => {
    if (draft.trim() !== String(value || '').trim()) {
      onSave(fieldKey, draft.trim());
    }
  };

  const stopBubble = (event) => event.stopPropagation();

  return (
    <div
      role={showPivotControls ? 'button' : undefined}
      tabIndex={showPivotControls ? 0 : undefined}
      title={
        previewMode
          ? fieldChanged
            ? 'Changed in this pivot variation'
            : 'Unchanged in this pivot variation'
          : isPivot
            ? 'Pinned — click to allow changes'
            : 'Click to pin (keep fixed)'
      }
      onClick={showPivotControls ? onTogglePivot : undefined}
      onKeyDown={
        showPivotControls
          ? (event) => {
              if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault();
                onTogglePivot?.();
              }
            }
          : undefined
      }
      className={`rounded border p-3 ${showPivotControls ? 'cursor-pointer' : ''}`}
      style={{
        borderColor: reviewBorderColor(status, isPivot, softPinned, previewMode && fieldChanged),
        background: reviewBackground(status, isPivot, softPinned, previewMode && fieldChanged),
        borderStyle: softPinned && isPivot && !previewMode ? 'dashed' : 'solid',
        borderWidth: previewMode && fieldChanged ? '2px' : '1px',
        opacity: optionalEmpty && !previewMode ? 0.75 : 1
      }}
    >
      <div className="mb-2 flex items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span
            className="inline-flex h-5 w-5 items-center justify-center rounded text-[10px] font-semibold"
            style={{
              background: isPivot ? 'var(--tnx-blue-light)' : 'var(--tnx-surface)',
              color: isPivot ? 'var(--tnx-blue)' : 'var(--tnx-text-secondary)',
              border: isPivot ? '1px solid var(--tnx-blue)' : '1px solid var(--tnx-border-light)'
            }}
          >
            {badge}
          </span>
          <span className="text-[11px] font-medium">{label}</span>
          {requirement && requirement !== 'required' && optionalEmpty && (
            <span
              className="rounded px-1 py-0.5 text-[9px] font-medium uppercase tracking-wide"
              style={{ background: 'var(--tnx-neutral-bg)', color: 'var(--tnx-text-muted)' }}
            >
              {requirementLabel}
            </span>
          )}
          {previewMode && fieldChanged && (
            <span
              className="rounded px-1 py-0.5 text-[9px] font-medium uppercase tracking-wide"
              style={{ background: 'var(--tnx-yellow)', color: 'var(--tnx-yellow-text)' }}
            >
              Changed
            </span>
          )}
          {softPinned && !previewMode && (
            <span
              className="rounded px-1 py-0.5 text-[9px] font-medium uppercase tracking-wide"
              style={{ background: 'var(--tnx-warn-bg)', color: 'var(--tnx-warn-text)' }}
            >
              May need review
            </span>
          )}
        </div>
        {showPivotControls && (
          <button
            type="button"
            title={isPivot ? 'Pinned — click to allow changes' : 'Click to pin (keep fixed)'}
            onClick={(event) => {
              stopBubble(event);
              onTogglePivot?.();
            }}
            className="rounded p-1"
            style={{
              background: isPivot ? 'var(--tnx-blue)' : 'transparent',
              color: isPivot ? 'var(--tnx-blue-text)' : 'var(--tnx-text-secondary)',
              border: isPivot ? '1px solid var(--tnx-blue)' : '1px solid var(--tnx-border-light)'
            }}
          >
            <Pin size={12} />
          </button>
        )}
      </div>

      {isEditable ? (
        <div className="space-y-2" onClick={stopBubble}>
          <textarea
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            rows={2}
            className="w-full cursor-text rounded border px-2 py-1.5 text-[11px] leading-relaxed"
            style={{ borderColor: 'var(--tnx-border)', background: 'var(--tnx-surface)' }}
          />
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleSave}
              className="rounded px-2 py-1 text-[10px] font-medium"
              style={{ background: 'var(--tnx-neutral-bg)', color: 'var(--tnx-text-secondary)' }}
            >
              Save
            </button>
          </div>
        </div>
      ) : (
        <p
          className="text-[11px] leading-relaxed"
          style={{ color: value ? 'var(--tnx-text-primary)' : 'var(--tnx-text-muted)' }}
        >
          {value || '—'}
        </p>
      )}
    </div>
  );
}
