import { useEffect, useRef, useState } from 'react';
import { Pencil, Pin } from 'lucide-react';
import { getPicoRequirements, getFieldRequirementLabel } from '../../utils/picoRequirements.js';
import { getFieldReview } from '../../utils/picoReview.js';

function reviewBorderColor(status, isPinned, previewChanged, previewMode, previewPinMatchesOriginal) {
  if (previewMode && isPinned) {
    return previewPinMatchesOriginal ? 'var(--tnx-blue)' : 'var(--tnx-yellow)';
  }
  if (!previewMode && isPinned) return 'var(--tnx-blue)';
  if (previewChanged) return 'var(--tnx-yellow)';
  if (status === 'block') return 'var(--tnx-danger-text)';
  if (status === 'warn') return 'var(--tnx-warn-border)';
  return 'var(--tnx-border)';
}

function reviewBackground(status, previewChanged) {
  if (previewChanged) return 'var(--tnx-yellow-light)';
  if (status === 'block') return 'var(--tnx-warn-bg)';
  if (status === 'warn') return 'var(--tnx-warn-bg)';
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
  baselineValue,
  hideControls = false,
  onTogglePivot,
  onSave
}) {
  const fieldReview = review ? getFieldReview(review, fieldKey) : { status: 'ok', comment: '', recommendsPivot: false, suggestion: '' };
  const { status } = fieldReview;
  const showPivotControls = !previewMode && !hideControls;
  const showPinControl = !hideControls && (showPivotControls || previewMode);
  const showEditControl = showPivotControls;
  const showHeaderControls = showPinControl || showEditControl;
  const requirement = studyTypeId ? getPicoRequirements(studyTypeId)[fieldKey] : null;
  const requirementLabel = studyTypeId ? getFieldRequirementLabel(fieldKey, studyTypeId) : null;

  const [draft, setDraft] = useState(value || '');
  const [isEditing, setIsEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const textareaRef = useRef(null);

  useEffect(() => {
    setDraft(value || '');
    setIsEditing(false);
  }, [value, previewMode]);

  const isDirty = draft.trim() !== String(value || '').trim();

  const startEditing = () => {
    setDraft(value || '');
    setIsEditing(true);
    requestAnimationFrame(() => textareaRef.current?.focus());
  };

  const handleSave = async () => {
    if (!isDirty || !onSave) {
      if (!isDirty) setIsEditing(false);
      return;
    }
    setSaving(true);
    try {
      await onSave(fieldKey, draft.trim());
      setIsEditing(false);
    } finally {
      setSaving(false);
    }
  };

  const editButtonActive = isEditing;
  const previewPinMatchesOriginal =
    previewMode &&
    isPivot &&
    String(value || '').trim() === String(baselineValue || '').trim();
  const previewPinIsGenerated = previewMode && isPivot && !previewPinMatchesOriginal;

  return (
    <div
      className="flex flex-col rounded border p-3"
      style={{
        borderColor: reviewBorderColor(
          status,
          isPivot,
          previewMode && fieldChanged,
          previewMode,
          previewPinMatchesOriginal
        ),
        background: reviewBackground(status, previewMode && fieldChanged),
        borderStyle: 'solid',
        borderWidth:
          (previewMode && isPivot) || (previewMode && fieldChanged) || (!previewMode && isPivot)
            ? '2px'
            : '1px',
        opacity: optionalEmpty && !previewMode ? 0.75 : 1
      }}
    >
      <div className="mb-2 flex items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span
            className="inline-flex h-5 w-5 items-center justify-center rounded text-[10px] font-semibold"
            style={{
              background:
                isPivot && (!previewMode || previewPinMatchesOriginal)
                  ? 'var(--tnx-blue-light)'
                  : previewPinIsGenerated
                    ? 'var(--tnx-yellow)'
                    : 'var(--tnx-surface)',
              color:
                isPivot && (!previewMode || previewPinMatchesOriginal)
                  ? 'var(--tnx-blue)'
                  : previewPinIsGenerated
                    ? 'var(--tnx-yellow-text)'
                    : 'var(--tnx-text-secondary)',
              border:
                isPivot && (!previewMode || previewPinMatchesOriginal)
                  ? '1px solid var(--tnx-blue)'
                  : previewPinIsGenerated
                    ? '1px solid var(--tnx-yellow)'
                    : '1px solid var(--tnx-border-light)'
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
        {showHeaderControls && (
          <div className="flex shrink-0 items-center gap-1">
            {showEditControl && (
              <button
                type="button"
                title={isEditing ? 'Editing' : 'Edit component'}
                onClick={startEditing}
                aria-pressed={isEditing}
                className="rounded p-1"
                style={{
                  background: editButtonActive ? 'var(--tnx-yellow-light)' : 'transparent',
                  color: editButtonActive ? 'var(--tnx-yellow-dark)' : 'var(--tnx-text-secondary)',
                  border: editButtonActive
                    ? '1px solid var(--tnx-yellow)'
                    : '1px solid var(--tnx-border-light)'
                }}
              >
                <Pencil size={12} />
              </button>
            )}
            {showPinControl && (
              <button
                type="button"
                title={
                  previewMode
                    ? isPivot
                      ? previewPinMatchesOriginal
                        ? 'Pinned original value for preview — click to unpin'
                        : 'Pinned generated value for preview — click to unpin'
                      : 'Pin for this preview only'
                    : isPivot
                      ? 'Pinned — click to allow changes'
                      : 'Click to pin (keep fixed)'
                }
                onClick={() => onTogglePivot?.()}
                className="rounded p-1"
                style={{
                  background: isPivot
                    ? previewPinIsGenerated
                      ? 'var(--tnx-yellow-dark)'
                      : 'var(--tnx-blue)'
                    : 'transparent',
                  color: isPivot
                    ? previewPinIsGenerated
                      ? '#fff'
                      : 'var(--tnx-blue-text)'
                    : 'var(--tnx-text-secondary)',
                  border: isPivot
                    ? previewPinIsGenerated
                      ? '1px solid var(--tnx-yellow-dark)'
                      : '1px solid var(--tnx-blue)'
                    : '1px solid var(--tnx-border-light)'
                }}
              >
                <Pin size={12} />
              </button>
            )}
          </div>
        )}
      </div>

      {isEditing && !previewMode ? (
        <>
          <textarea
            ref={textareaRef}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            rows={2}
            className="w-full resize-y rounded border px-2 py-1.5 text-[11px] leading-relaxed"
            style={{
              borderColor: 'var(--tnx-yellow)',
              background: 'var(--tnx-yellow-light)',
              color: 'var(--tnx-text-primary)'
            }}
            placeholder={`Enter ${label.toLowerCase()}…`}
          />

          <div className="mt-2 flex items-center justify-start gap-2">
            <button
              type="button"
              onClick={handleSave}
              disabled={!isDirty || saving}
              className="rounded px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide disabled:cursor-not-allowed disabled:opacity-40"
              style={{
                background: isDirty ? 'var(--tnx-yellow)' : 'var(--tnx-neutral-bg)',
                color: isDirty ? 'var(--tnx-yellow-text)' : 'var(--tnx-text-muted)',
                border: isDirty ? '1px solid var(--tnx-yellow)' : '1px solid var(--tnx-border-light)'
              }}
            >
              {saving ? 'Saving…' : 'Save'}
            </button>
            <button
              type="button"
              onClick={() => {
                setDraft(value || '');
                setIsEditing(false);
              }}
              disabled={saving}
              className="rounded px-2 py-1 text-[10px] font-medium disabled:opacity-40"
              style={{ background: 'transparent', color: 'var(--tnx-text-secondary)' }}
            >
              Cancel
            </button>
          </div>
        </>
      ) : (
        <>
          <p
            className="text-[11px] leading-relaxed"
            style={{ color: value ? 'var(--tnx-text-primary)' : 'var(--tnx-text-muted)' }}
            title={
              previewMode
                ? fieldChanged
                  ? 'Changed in this pivot variation'
                  : isPivot
                    ? 'Fixed in this pivot variation'
                    : 'Unchanged in this pivot variation'
                : undefined
            }
          >
            {value || '—'}
          </p>
        </>
      )}
    </div>
  );
}
