import { ChevronDown, ChevronUp } from 'lucide-react';
import { useState } from 'react';

export function ProsCons({ concerns = [], onDismiss, onFix, sectionKey }) {
  const [open, setOpen] = useState(false);
  if (!concerns.length) return null;

  return (
    <div className="mt-2">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex items-center gap-1 text-[11px] font-medium"
        style={{ color: 'var(--tnx-text-secondary)' }}
      >
        {open ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
        AI concerns ({concerns.filter((c) => !c.dismissed).length})
      </button>
      {open && (
        <ul className="mt-2 space-y-2 rounded border p-2" style={{ borderColor: 'var(--tnx-border)', background: 'var(--tnx-neutral-bg)' }}>
          {concerns.map((concern, index) => (
            <li
              key={`${sectionKey}-${index}`}
              className={`text-[11px] ${concern.dismissed ? 'line-through opacity-60' : ''}`}
              style={{ color: 'var(--tnx-text-secondary)' }}
            >
              <span className="mr-2 rounded px-1.5 py-0.5 text-[9px] uppercase" style={{ background: 'var(--tnx-warn-bg)', color: 'var(--tnx-warn-text)' }}>
                {concern.type || 'warning'}
              </span>
              {concern.text}
              {!concern.dismissed && (
                <span className="ml-2 inline-flex gap-2">
                  <button type="button" className="text-[10px] underline" style={{ color: 'var(--tnx-text-link)' }} onClick={() => onDismiss?.(sectionKey, index)}>
                    Dismiss
                  </button>
                  {onFix && (
                    <button type="button" className="text-[10px] underline" style={{ color: 'var(--tnx-text-link)' }} onClick={() => onFix(concern, index)}>
                      Fix
                    </button>
                  )}
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
