import { Check, ChevronLeft, ChevronRight, Loader2, Pin, Sparkles } from 'lucide-react';
import { AgentBadge } from './AgentBadge.jsx';
import { buildSpecificAim } from '../../utils/pivotSpecificAim.js';

const NOVELTY_LABELS = {
  novel: 'Novel',
  adjacent: 'Adjacent',
  high: 'High overlap'
};

const PIVOT_BADGES = [
  { key: 'population', letter: 'P', label: 'Population' },
  { key: 'exposure', letter: 'I', label: 'Intervention' },
  { key: 'comparator', letter: 'C', label: 'Comparator' },
  { key: 'outcome', letter: 'O', label: 'Outcome' }
];

function RoundNavButton({ direction, disabled, onClick }) {
  const Icon = direction === 'prev' ? ChevronLeft : ChevronRight;
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border disabled:cursor-not-allowed disabled:opacity-35"
      style={{
        borderColor: 'var(--tnx-border)',
        background: 'var(--tnx-surface)',
        color: 'var(--tnx-text-secondary)'
      }}
      aria-label={direction === 'prev' ? 'Previous variation' : 'Next variation'}
    >
      <Icon size={20} />
    </button>
  );
}

export function PivotVariantStepper({
  pivotCandidates = [],
  activeVariantIndex = 0,
  customPivotPrompt = '',
  onCustomPivotPromptChange,
  onVariantIndexChange,
  onApplyVariant,
  canSuggestPivotPrompt = false,
  suggestPivotPromptHint,
  suggestingPivotPrompt = false,
  onSuggestCustomPivotPrompt,
  pivotAxes = null,
  onTogglePivotAxis
}) {
  const totalSlots = 1 + pivotCandidates.length;
  const canPrev = activeVariantIndex > 0;
  const canNext = activeVariantIndex < totalSlots - 1;
  const isPreview = activeVariantIndex > 0;
  const activeVariant = isPreview ? pivotCandidates[activeVariantIndex - 1] : null;

  const pinned = {
    population: pivotAxes?.population?.pinned === true,
    exposure: pivotAxes?.exposure?.pinned === true,
    comparator: pivotAxes?.comparator?.pinned === true,
    outcome: pivotAxes?.outcome?.pinned === true
  };
  const anyPinned = Object.values(pinned).some(Boolean);

  const slotLabel =
    activeVariantIndex === 0
      ? 'Current design'
      : activeVariant?.label || `Variation ${activeVariantIndex}`;

  const specificAim = activeVariant
    ? activeVariant.specificAim || buildSpecificAim(activeVariant.spec || activeVariant)
    : null;

  return (
    <div className="mb-3 flex items-stretch gap-2">
      <RoundNavButton
        direction="prev"
        disabled={!canPrev}
        onClick={() => onVariantIndexChange(activeVariantIndex - 1)}
      />

      <div
        className="flex min-w-0 flex-1 flex-col rounded border px-3 py-2.5"
        style={{ borderColor: 'var(--tnx-border)', background: 'var(--tnx-neutral-bg)' }}
      >
        <div className="mb-1.5 flex items-center justify-between gap-2">
          <p className="text-[9px] font-medium uppercase tracking-wide" style={{ color: 'var(--tnx-text-muted)' }}>
            {isPreview ? 'Specific aim' : 'Custom pivot direction'}
          </p>
          <span className="text-[10px]" style={{ color: 'var(--tnx-text-muted)' }}>
            {activeVariantIndex + 1} / {totalSlots}
          </span>
        </div>

        {isPreview ? (
          <div className="min-h-[3rem] flex-1">
            <p className="text-[11px] font-medium" style={{ color: 'var(--tnx-text-primary)' }}>
              {slotLabel}
              {activeVariant?.noveltyFlag && (
                <span className="ml-2 text-[10px] font-normal" style={{ color: 'var(--tnx-text-secondary)' }}>
                  {NOVELTY_LABELS[activeVariant.noveltyFlag] || activeVariant.noveltyFlag}
                </span>
              )}
            </p>
            <p className="mt-1 text-[11px] leading-relaxed" style={{ color: 'var(--tnx-text-primary)' }}>
              {specificAim}
            </p>
          </div>
        ) : (
          <>
            <textarea
              value={customPivotPrompt}
              onChange={(e) => onCustomPivotPromptChange?.(e.target.value)}
              rows={2}
              placeholder="Optional: describe a custom change you want generated in the next pivot variants…"
              className="min-h-[3rem] w-full resize-y rounded border px-2.5 py-2 text-[11px] leading-relaxed"
              style={{
                borderColor: 'var(--tnx-border)',
                background: 'var(--tnx-surface)',
                color: 'var(--tnx-text-primary)'
              }}
            />
            <div className="mt-2 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span
                  className="inline-flex h-6 w-6 items-center justify-center rounded border"
                  style={{
                    background: anyPinned ? 'var(--tnx-blue-light)' : 'var(--tnx-neutral-bg)',
                    color: anyPinned ? 'var(--tnx-blue)' : 'var(--tnx-text-muted)',
                    borderColor: anyPinned ? 'var(--tnx-blue)' : 'var(--tnx-border-light)'
                  }}
                  title="Pinned components will stay fixed in generated variants."
                >
                  <Pin size={14} />
                </span>

                {PIVOT_BADGES.map(({ key, letter, label }) => {
                  const isPinned = pinned[key];
                  return (
                    <button
                      key={key}
                      type="button"
                      aria-pressed={isPinned}
                      onClick={() => onTogglePivotAxis?.(key)}
                      className="inline-flex h-6 min-w-[24px] cursor-pointer items-center justify-center rounded border px-1 text-[10px] font-semibold"
                      style={{
                        background: isPinned ? 'var(--tnx-blue-light)' : 'var(--tnx-surface)',
                        color: isPinned ? 'var(--tnx-blue)' : 'var(--tnx-text-secondary)',
                        borderColor: isPinned ? 'var(--tnx-blue)' : 'var(--tnx-border-light)'
                      }}
                      title={
                        isPinned
                          ? `Unpin ${label} (may change in variants)`
                          : `Pin ${label} (keep fixed)`
                      }
                    >
                      {letter}
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={onSuggestCustomPivotPrompt}
                disabled={!canSuggestPivotPrompt || suggestingPivotPrompt}
                title={
                  suggestPivotPromptHint ||
                  (canSuggestPivotPrompt
                    ? 'Generate a pivot direction from your project and research gap'
                    : 'Search prior work first to enable AI suggestions')
                }
                className="inline-flex items-center gap-1.5 rounded px-2.5 py-1.5 text-[10px] font-medium disabled:cursor-not-allowed disabled:opacity-50"
                style={{
                  background: canSuggestPivotPrompt
                    ? anyPinned
                      ? 'var(--tnx-blue)'
                      : 'var(--tnx-blue-light)'
                    : 'var(--tnx-neutral-bg)',
                  color: canSuggestPivotPrompt
                    ? anyPinned
                      ? 'var(--tnx-blue-text)'
                      : 'var(--tnx-blue)'
                    : 'var(--tnx-text-muted)',
                  border: canSuggestPivotPrompt
                    ? anyPinned
                      ? '1px solid var(--tnx-blue)'
                      : '1px solid var(--tnx-blue)'
                    : '1px solid var(--tnx-border)'
                }}
              >
                <AgentBadge size={9} />
                {suggestingPivotPrompt ? (
                  <Loader2 size={11} className="animate-spin" />
                ) : (
                  <Sparkles size={11} />
                )}
                Suggest with AI
              </button>
            </div>
          </>
        )}

        {isPreview && activeVariant && (
          <div className="mt-2 flex justify-end">
            <button
              type="button"
              onClick={() => onApplyVariant(activeVariant)}
              className="inline-flex items-center gap-1 rounded px-2.5 py-1.5 text-[10px] font-medium"
              style={{ background: 'var(--tnx-blue)', color: 'var(--tnx-blue-text)' }}
            >
              <Check size={12} />
              Apply variation
            </button>
          </div>
        )}
      </div>

      <RoundNavButton
        direction="next"
        disabled={!canNext}
        onClick={() => onVariantIndexChange(activeVariantIndex + 1)}
      />
    </div>
  );
}
