import { ChevronDown, ChevronUp } from 'lucide-react';
import { useState } from 'react';
import { BinaryBadge } from './BinaryBadge.jsx';

export function ProsCons({ concerns = [], onDismiss, onEdit, onFix }) {
  const [open, setOpen] = useState(false);
  const active = concerns.filter((c) => !c.dismissed);

  if (!concerns.length) return null;

  return (
    <div className="relative">
      <button
        type="button"
        className="flex items-center gap-1 rounded px-2 py-1 text-xs font-medium"
        style={{ background: 'var(--tnx-neutral-bg)', color: 'var(--tnx-text-secondary)' }}
        onClick={() => setOpen(!open)}
      >
        {open ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
        Concerns ({active.length})
      </button>
      {open ? (
        <div
          className="absolute right-0 z-10 mt-1 w-72 rounded border p-3 shadow-lg"
          style={{ background: 'var(--tnx-surface)', borderColor: 'var(--tnx-border)' }}
        >
          {concerns.map((concern, index) => (
            <div
              key={index}
              className="mb-2 border-b pb-2 last:mb-0 last:border-0 last:pb-0"
              style={{
                borderColor: 'var(--tnx-border-light)',
                opacity: concern.dismissed ? 0.5 : 1,
                textDecoration: concern.dismissed ? 'line-through' : 'none'
              }}
            >
              <div className="mb-1 flex items-start gap-2">
                <BinaryBadge verdict={concern.type === 'pro' ? 'yes' : 'no'} />
                <span className="flex-1 text-xs">{concern.text}</span>
              </div>
              {!concern.dismissed ? (
                <div className="flex gap-1">
                  <button
                    type="button"
                    className="rounded px-2 py-0.5 text-xs"
                    style={{ background: 'var(--tnx-neutral-bg)' }}
                    onClick={() => onDismiss?.(index)}
                  >
                    Dismiss
                  </button>
                  <button
                    type="button"
                    className="rounded px-2 py-0.5 text-xs"
                    style={{ background: 'var(--tnx-neutral-bg)' }}
                    onClick={() => onEdit?.(index)}
                  >
                    Edit
                  </button>
                  {onFix ? (
                    <button
                      type="button"
                      className="rounded px-2 py-0.5 text-xs text-white"
                      style={{ background: 'var(--tnx-blue)' }}
                      onClick={() => onFix(index)}
                    >
                      Fix
                    </button>
                  ) : null}
                </div>
              ) : null}
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}
