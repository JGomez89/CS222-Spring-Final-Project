export function BinaryBadge({ verdict }) {
  const isYes = String(verdict).toLowerCase() === 'yes';
  return (
    <span
      className="inline-flex items-center rounded px-2 py-0.5 text-xs font-semibold uppercase"
      style={{
        background: isYes ? 'var(--tnx-success-bg)' : 'var(--tnx-danger-bg)',
        color: isYes ? 'var(--tnx-success-text)' : 'var(--tnx-danger-text)',
        border: `1px solid ${isYes ? 'var(--tnx-success-border)' : 'var(--tnx-danger-border)'}`
      }}
    >
      {isYes ? 'Yes' : 'No'}
    </span>
  );
}
