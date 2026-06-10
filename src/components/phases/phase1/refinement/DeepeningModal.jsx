import { createPortal } from 'react-dom';
import { X } from 'lucide-react';

export function DeepeningModal({ deepening, selectedIndex, onSelect, onDone, onClose }) {
  if (!deepening?.options?.length) return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center p-4"
      style={{ background: 'rgba(0,0,0,0.45)' }}
      onClick={onClose}
      role="presentation"
    >
      <div
        className="w-full max-w-md rounded border p-4 shadow-lg"
        style={{ borderColor: 'var(--tnx-border)', background: 'var(--tnx-surface)' }}
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
      >
        <div className="flex items-start justify-between gap-3">
          <h4 className="text-[13px] font-medium">Deepen this choice</h4>
          <button type="button" onClick={onClose} className="shrink-0 rounded p-1" aria-label="Close">
            <X size={14} />
          </button>
        </div>
        <p className="mt-2 text-[11px] leading-relaxed" style={{ color: 'var(--tnx-text-secondary)' }}>
          {deepening.prompt}
        </p>
        <div className="mt-4 space-y-2">
          {deepening.options.map((opt) => {
            const selected = selectedIndex === opt.index;
            return (
              <button
                key={opt.index}
                type="button"
                onClick={() => onSelect(opt.index)}
                className="w-full rounded border px-3 py-2 text-left transition-colors"
                style={{
                  borderColor: selected ? 'var(--tnx-teal)' : 'var(--tnx-border)',
                  background: selected ? 'var(--tnx-teal-light)' : 'var(--tnx-neutral-bg)'
                }}
              >
                <p className="text-[11px] font-medium">{opt.label}</p>
                {opt.description && (
                  <p className="mt-0.5 text-[10px]" style={{ color: 'var(--tnx-text-secondary)' }}>
                    {opt.description}
                  </p>
                )}
              </button>
            );
          })}
        </div>
        <div className="mt-4 flex justify-end">
          <button
            type="button"
            onClick={onDone}
            disabled={selectedIndex == null}
            className="rounded px-3 py-1.5 text-[11px] font-medium disabled:opacity-50"
            style={{ background: 'var(--tnx-teal)', color: '#fff' }}
          >
            Done
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
