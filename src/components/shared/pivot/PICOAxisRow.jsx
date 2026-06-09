import { ArrowRight, Lock, Pin, PinOff } from 'lucide-react';
import { SaturationBadge } from './SaturationBadge.jsx';
import { picoAxisToKey } from '../../../utils/pivotAdapters.js';

const AXIS_LABELS = { P: 'Population', I: 'Intervention', C: 'Comparator', O: 'Outcome' };

export function PICOAxisRow({
  axis,
  currentValue,
  proposedValue,
  isChanging,
  isPinned,
  isSaturated,
  onTogglePin
}) {
  const key = picoAxisToKey(axis);
  const ariaLabel = isChanging
    ? `${AXIS_LABELS[axis]}: changing from ${currentValue || 'empty'} to ${proposedValue || 'empty'}`
    : `${AXIS_LABELS[axis]}: unchanged`;

  return (
    <div
      className={`tnx-pivot-axis-row rounded border px-2.5 py-2 ${isPinned ? 'tnx-pivot-axis-row--pinned' : ''} ${isChanging ? 'tnx-pivot-axis-row--changing' : ''}`}
      style={{
        borderColor: 'var(--tnx-border-light)',
        background: isChanging ? 'rgba(0, 163, 173, 0.08)' : 'var(--tnx-surface)',
        borderLeft: isPinned ? '2px solid var(--tnx-teal)' : undefined
      }}
      aria-label={ariaLabel}
    >
      <div className="flex items-start gap-2">
        <span
          className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded text-[10px] font-semibold"
          style={{
            background: isPinned ? 'var(--tnx-blue-light)' : 'var(--tnx-neutral-bg)',
            color: isPinned ? 'var(--tnx-blue)' : 'var(--tnx-text-secondary)'
          }}
        >
          {axis}
        </span>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            {isSaturated && <SaturationBadge />}
            <button
              type="button"
              role="button"
              aria-pressed={isPinned}
              aria-label={`Pin ${AXIS_LABELS[axis]} axis`}
              onClick={() => onTogglePin(key)}
              className="inline-flex rounded p-0.5"
              style={{
                background: isPinned ? 'var(--tnx-blue)' : 'transparent',
                color: isPinned ? 'var(--tnx-blue-text)' : 'var(--tnx-text-muted)'
              }}
            >
              {isPinned ? <Pin size={11} /> : <PinOff size={11} />}
            </button>
          </div>

          <p className="mt-1 text-[10px] leading-relaxed" style={{ color: 'var(--tnx-text-secondary)' }}>
            {currentValue || <span className="italic">Empty</span>}
          </p>

          <div className="mt-1 flex items-start gap-1">
            {isChanging ? (
              <ArrowRight size={11} className="mt-0.5 shrink-0" style={{ color: 'var(--tnx-teal)' }} />
            ) : (
              <Lock size={11} className="mt-0.5 shrink-0" style={{ color: 'var(--tnx-text-muted)' }} />
            )}
            <p
              className="text-[10px] leading-relaxed"
              style={{
                color: isChanging ? 'var(--tnx-text-primary)' : 'var(--tnx-text-muted)',
                fontWeight: isChanging ? 500 : 400,
                fontStyle: isChanging ? 'normal' : 'italic'
              }}
            >
              {isPinned ? 'Pinned' : isChanging ? proposedValue || '—' : 'Unchanged'}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
