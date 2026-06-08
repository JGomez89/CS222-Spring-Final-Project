const COMPONENT_LABELS = {
  indexEvent: 'Index event',
  washoutPeriod: 'Washout period',
  followUpWindow: 'Follow-up window'
};

const LEVEL_STYLE = {
  specific: { bg: 'var(--tnx-teal-light)', text: 'var(--tnx-teal)', label: 'SPECIFIC' },
  vague: { bg: 'var(--tnx-warn-bg)', text: 'var(--tnx-warn-text)', label: 'VAGUE' },
  absent: { bg: 'var(--tnx-danger-bg)', text: 'var(--tnx-danger-text)', label: 'ABSENT' }
};

function ComponentLevelBadge({ level }) {
  const style = LEVEL_STYLE[level] || LEVEL_STYLE.vague;
  return (
    <span
      className="rounded px-1 py-0.5 text-[8px] font-semibold uppercase"
      style={{ background: style.bg, color: style.text }}
    >
      {style.label}
    </span>
  );
}

export function TemporalSpecificityRow({ check }) {
  if (!check) {
    return (
      <p className="italic" style={{ color: 'var(--tnx-text-muted)' }}>
        Temporal specificity check pending…
      </p>
    );
  }

  const statusLabel = (check.status || 'pending').toUpperCase();

  return (
    <div className="mt-3 border-t pt-2" style={{ borderColor: 'var(--tnx-border-light)' }}>
      <p className="mb-2 font-medium">Temporal specificity — {statusLabel}</p>
      <div className="space-y-2">
        {(check.components || []).map((comp) => (
          <div key={comp.name}>
            <div className="flex items-center justify-between gap-2">
              <span className="font-medium">{COMPONENT_LABELS[comp.name] || comp.name}</span>
              <ComponentLevelBadge level={comp.level} />
            </div>
            {comp.level !== 'specific' && comp.issue && (
              <p className="mt-0.5" style={{ color: 'var(--tnx-warn-text)' }}>{comp.issue}</p>
            )}
            {comp.level !== 'specific' && comp.suggestion && (
              <p style={{ color: 'var(--tnx-text-secondary)' }}>Suggestion: {comp.suggestion}</p>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
