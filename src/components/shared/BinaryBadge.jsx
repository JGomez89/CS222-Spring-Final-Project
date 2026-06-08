export function BinaryBadge({ verdict }) {
  const yes = verdict === 'yes' || verdict === true;
  return (
    <span
      className="inline-flex rounded px-2 py-0.5 text-[10px] font-medium uppercase tracking-wide"
      style={{
        background: yes ? 'var(--tnx-success-bg)' : 'var(--tnx-danger-bg)',
        color: yes ? 'var(--tnx-success-text)' : 'var(--tnx-danger-text)',
        border: `1px solid ${yes ? 'var(--tnx-success-border)' : 'var(--tnx-danger-border)'}`
      }}
    >
      {yes ? 'Yes' : 'No'}
    </span>
  );
}
