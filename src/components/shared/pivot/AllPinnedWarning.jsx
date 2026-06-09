import { AlertTriangle } from 'lucide-react';

export function AllPinnedWarning() {
  return (
    <div
      role="status"
      className="mt-2 flex items-start gap-2 rounded border px-2.5 py-2 text-[10px] leading-relaxed"
      style={{
        background: 'var(--tnx-warn-bg)',
        color: 'var(--tnx-warn-text)',
        borderColor: 'var(--tnx-warn-border)'
      }}
    >
      <AlertTriangle size={12} className="mt-0.5 shrink-0" />
      <span>Unpin at least one element to pivot.</span>
    </div>
  );
}
