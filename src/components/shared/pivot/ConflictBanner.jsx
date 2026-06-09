import { Ban } from 'lucide-react';

export function ConflictBanner({ message }) {
  if (!message) return null;

  return (
    <div
      role="alert"
      className="tnx-pivot-conflict mt-2 flex items-start gap-2 rounded border px-2.5 py-2 text-[10px] leading-relaxed"
      style={{
        background: 'var(--tnx-danger-bg)',
        color: 'var(--tnx-danger-text)',
        borderColor: 'var(--tnx-danger-border)'
      }}
    >
      <Ban size={12} className="mt-0.5 shrink-0" />
      <span>{message}</span>
    </div>
  );
}
