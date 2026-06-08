const STATUS_STYLE = {
  pass: { bg: 'var(--tnx-success-bg)', text: 'var(--tnx-success-text)', label: 'PASS' },
  warn: { bg: 'var(--tnx-warn-bg)', text: 'var(--tnx-warn-text)', label: 'WARN' },
  fail: { bg: 'var(--tnx-danger-bg)', text: 'var(--tnx-danger-text)', label: 'FAIL' },
  complete: { bg: 'var(--tnx-success-bg)', text: 'var(--tnx-success-text)', label: 'COMPLETE' },
  incomplete: { bg: 'var(--tnx-neutral-bg)', text: 'var(--tnx-neutral-text)', label: 'INCOMPLETE' },
  pending: { bg: 'var(--tnx-neutral-bg)', text: 'var(--tnx-neutral-text)', label: 'PENDING' },
  running: { bg: 'var(--tnx-blue-light)', text: 'var(--tnx-blue)', label: '…' }
};

export function StatusBadge({ status, running }) {
  const key = running ? 'running' : status || 'pending';
  const style = STATUS_STYLE[key] || STATUS_STYLE.pending;
  return (
    <span
      className="rounded px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wide"
      style={{ background: style.bg, color: style.text }}
    >
      {running ? '…' : style.label}
    </span>
  );
}

export function CheckRow({ id, label, status, running, children, defaultOpen = false }) {
  return (
    <details className="rounded border" style={{ borderColor: 'var(--tnx-border)' }} open={defaultOpen}>
      <summary className="flex cursor-pointer items-center justify-between gap-2 px-2.5 py-2 text-[11px]">
        <span className="font-medium">{label}</span>
        <StatusBadge status={status} running={running} />
      </summary>
      {children && (
        <div className="border-t px-2.5 py-2 text-[10px]" style={{ borderColor: 'var(--tnx-border-light)' }}>
          {children}
        </div>
      )}
    </details>
  );
}
