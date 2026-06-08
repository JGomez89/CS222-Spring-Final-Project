import { Check, ChevronDown } from 'lucide-react';
import { useState } from 'react';
import { buildSpecificAim } from '../../utils/pivotSpecificAim.js';

const NOVELTY_LABELS = {
  novel: '🟢 Novel',
  adjacent: '🟡 Adjacent',
  high: '🔴 High overlap'
};

const PICO_ROWS = [
  { key: 'population', badge: 'P', label: 'Population' },
  { key: 'exposure', badge: 'I', label: 'Intervention / Exposure' },
  { key: 'comparator', badge: 'C', label: 'Comparator' },
  { key: 'outcome', badge: 'O', label: 'Outcome' }
];

function fieldChanged(currentPico, spec, key) {
  const current = String(currentPico?.[key] || '').trim();
  const next = String(spec?.[key] || '').trim();
  return current !== next;
}

function PicoBadge({ badge, changed }) {
  return (
    <span
      className="inline-flex h-5 w-5 items-center justify-center rounded text-[10px] font-semibold"
      style={{
        background: changed ? 'var(--tnx-warn-bg)' : 'var(--tnx-neutral-bg)',
        color: changed ? 'var(--tnx-warn-text)' : 'var(--tnx-text-muted)',
        border: changed ? '1px solid var(--tnx-warn-border)' : '1px solid transparent'
      }}
    >
      {badge}
    </span>
  );
}

export function PivotVariantCard({ variant, currentPico, onUse }) {
  const [expanded, setExpanded] = useState(false);
  const spec = variant.spec || variant;
  const coherenceConflicts = variant.coherenceConflicts || [];
  const softPinnedChanges = variant.softPinnedChanges || [];
  const specificAim = variant.specificAim || buildSpecificAim(spec);

  const picoChangeState = PICO_ROWS.map(({ key, badge }) => ({
    key,
    badge,
    changed: fieldChanged(currentPico, spec, key) || softPinnedChanges.includes(key)
  }));

  return (
    <div
      className="overflow-hidden rounded border text-[11px]"
      style={{ borderColor: 'var(--tnx-border)', background: 'var(--tnx-neutral-bg)' }}
    >
      <div className="p-3">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <p className="font-medium" style={{ color: 'var(--tnx-text-primary)' }}>
            {variant.label}
          </p>
          {variant.noveltyFlag && (
            <span className="shrink-0 text-[10px]" style={{ color: 'var(--tnx-text-secondary)' }}>
              {NOVELTY_LABELS[variant.noveltyFlag] || variant.noveltyFlag}
            </span>
          )}
        </div>

        <p
          className="mt-2 text-[9px] font-medium uppercase tracking-wide"
          style={{ color: 'var(--tnx-text-muted)' }}
        >
          Specific aim
        </p>
        <p className="mt-0.5 leading-relaxed" style={{ color: 'var(--tnx-text-primary)' }}>
          {specificAim}
        </p>

        <button
          type="button"
          onClick={onUse}
          className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded px-3 py-2 text-[11px] font-medium"
          style={{ background: 'var(--tnx-blue)', color: 'var(--tnx-blue-text)' }}
        >
          <Check size={13} />
          Use this pivot idea
        </button>

        {expanded && (
          <div className="mt-3 space-y-2">
            {variant.rationale && (
              <p className="leading-relaxed" style={{ color: 'var(--tnx-text-secondary)' }}>
                {variant.rationale}
              </p>
            )}

            {coherenceConflicts.length > 0 && (
              <p className="text-[10px]" style={{ color: 'var(--tnx-warn-text)' }}>
                Coherence warnings on {coherenceConflicts.join(', ')}.
              </p>
            )}

            <div className="space-y-1.5">
              {PICO_ROWS.map(({ key, badge, label }) => {
                const value = spec[key];
                const changed = fieldChanged(currentPico, spec, key);
                const softChanged = softPinnedChanges.includes(key);
                const hasConflict = coherenceConflicts.includes(key);
                if (!value && !changed && !hasConflict) return null;

                return (
                  <div
                    key={key}
                    className="rounded border px-2 py-1.5"
                    style={{
                      borderColor: hasConflict
                        ? 'var(--tnx-danger-text)'
                        : changed || softChanged
                          ? 'var(--tnx-warn-border)'
                          : 'var(--tnx-border)',
                      background: hasConflict
                        ? 'var(--tnx-danger-bg)'
                        : changed || softChanged
                          ? 'var(--tnx-warn-bg)'
                          : 'var(--tnx-surface)'
                    }}
                  >
                    <div className="mb-0.5 flex items-center gap-1.5">
                      <PicoBadge badge={badge} changed={changed || softChanged} />
                      <span
                        className="text-[9px] font-medium uppercase tracking-wide"
                        style={{ color: 'var(--tnx-text-muted)' }}
                      >
                        {label}
                      </span>
                      {softChanged && (
                        <span
                          className="rounded px-1 py-0.5 text-[8px] font-medium uppercase tracking-wide"
                          style={{ background: 'var(--tnx-warn-bg)', color: 'var(--tnx-warn-text)' }}
                        >
                          Soft-pinned change
                        </span>
                      )}
                      {hasConflict && (
                        <span
                          className="rounded px-1 py-0.5 text-[8px] font-medium uppercase tracking-wide"
                          style={{ background: 'var(--tnx-danger-bg)', color: 'var(--tnx-danger-text)' }}
                        >
                          Coherence warning
                        </span>
                      )}
                    </div>
                    <p
                      className="leading-relaxed"
                      style={{ color: value ? 'var(--tnx-text-primary)' : 'var(--tnx-text-muted)' }}
                    >
                      {value || '—'}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      <button
        type="button"
        onClick={() => setExpanded((open) => !open)}
        className="flex w-full items-center gap-2 border-t px-3 py-2 text-left"
        style={{ borderColor: 'var(--tnx-border-light)' }}
        aria-expanded={expanded}
      >
        <ChevronDown
          size={14}
          className={`shrink-0 transition-transform ${expanded ? 'rotate-180' : ''}`}
          style={{ color: 'var(--tnx-text-muted)' }}
        />
        <span className="flex items-center gap-1.5">
          {picoChangeState.map(({ key, badge, changed }) => (
            <PicoBadge key={key} badge={badge} changed={changed} />
          ))}
        </span>
      </button>
    </div>
  );
}
