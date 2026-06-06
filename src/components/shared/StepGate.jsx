export function StepGate({ canAdvance, message, children }) {
  return (
    <div>
      {!canAdvance && message ? (
        <div
          className="mb-4 rounded border px-4 py-3 text-sm"
          style={{
            background: 'var(--tnx-warn-bg)',
            borderColor: 'var(--tnx-warn-border)',
            color: 'var(--tnx-warn-text)'
          }}
        >
          {message}
        </div>
      ) : null}
      {children}
    </div>
  );
}
