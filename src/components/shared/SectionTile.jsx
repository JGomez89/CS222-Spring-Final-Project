export function SectionTile({ step, totalSteps, title, subtitle, children, className = '' }) {
  return (
    <section
      className={`rounded-lg border p-5 ${className}`}
      style={{ background: 'var(--tnx-surface)', borderColor: 'var(--tnx-border)' }}
    >
      <div className="mb-4 flex items-start justify-between gap-3">
        <div>
          {title && <h3 className="text-[13px] font-medium">{title}</h3>}
          {subtitle && (
            <p className="mt-1 text-[11px] leading-relaxed" style={{ color: 'var(--tnx-text-secondary)' }}>
              {subtitle}
            </p>
          )}
        </div>
        {step != null && totalSteps != null && (
          <span
            className="shrink-0 rounded px-2 py-0.5 text-[9px] font-medium uppercase tracking-wide"
            style={{ background: 'var(--tnx-neutral-bg)', color: 'var(--tnx-text-muted)' }}
          >
            Step {step} of {totalSteps}
          </span>
        )}
      </div>
      {children}
    </section>
  );
}
