import { Lock } from 'lucide-react';

export function SessionAnchorBar({ studyTypeLabel, therapeuticAreaLabel }) {
  return (
    <div
      className="tnx-pivot-anchor flex items-center gap-2 border-b px-3 py-2"
      style={{
        background: 'var(--tnx-neutral-bg)',
        borderColor: 'var(--tnx-border-light)'
      }}
      title="These are committed at session start and cannot be changed. They constrain all pivot suggestions."
    >
      <Lock size={12} style={{ color: 'var(--tnx-text-muted)' }} aria-hidden />
      <span
        className="text-[10px] tracking-wide"
        style={{ color: 'var(--tnx-text-muted)', letterSpacing: '0.04em' }}
      >
        {studyTypeLabel}
        <span className="mx-1.5">·</span>
        {therapeuticAreaLabel}
      </span>
    </div>
  );
}
