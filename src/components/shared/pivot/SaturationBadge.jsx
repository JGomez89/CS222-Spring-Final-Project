export function SaturationBadge() {
  return (
    <span
      className="rounded px-1.5 py-0.5 text-[9px] font-medium uppercase tracking-wide"
      style={{
        background: 'var(--tnx-danger-bg)',
        color: 'var(--tnx-danger-text)',
        border: '1px solid var(--tnx-danger-border)'
      }}
    >
      Saturated
    </span>
  );
}
