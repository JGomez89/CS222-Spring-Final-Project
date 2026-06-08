const FIELD_LABELS = {
  population: 'Population',
  intervention: 'Intervention',
  comparator: 'Comparator',
  outcome: 'Outcome'
};

const LEVEL_STYLE = {
  specific: { bg: 'var(--tnx-teal-light)', text: 'var(--tnx-teal)', label: 'SPECIFIC' },
  moderate: { bg: 'var(--tnx-neutral-bg)', text: 'var(--tnx-text-muted)', label: 'MODERATE' },
  vague: { bg: 'var(--tnx-warn-bg)', text: 'var(--tnx-warn-text)', label: 'VAGUE' },
  na: { bg: 'var(--tnx-neutral-bg)', text: 'var(--tnx-text-muted)', label: 'N/A' }
};

function LevelBadge({ level, applicable }) {
  const key = applicable === false ? 'na' : level || 'vague';
  const style = LEVEL_STYLE[key] || LEVEL_STYLE.vague;
  return (
    <span
      className="rounded px-1 py-0.5 text-[8px] font-semibold uppercase"
      style={{ background: style.bg, color: style.text }}
    >
      {style.label}
    </span>
  );
}

export function SpecificityDimensionList({ dimensions = [] }) {
  if (!dimensions.length) {
    return (
      <p className="italic" style={{ color: 'var(--tnx-text-muted)' }}>
        Specificity check pending…
      </p>
    );
  }

  return (
    <div className="space-y-2">
      {dimensions.map((dim) => (
        <div key={dim.field}>
          <div className="flex items-center justify-between gap-2">
            <span className="font-medium">{FIELD_LABELS[dim.field] || dim.field}</span>
            <LevelBadge level={dim.level} applicable={dim.applicable} />
          </div>
          {dim.applicable !== false && dim.level !== 'specific' && dim.issue && (
            <p className="mt-0.5" style={{ color: 'var(--tnx-warn-text)' }}>{dim.issue}</p>
          )}
          {dim.applicable !== false && dim.level !== 'specific' && dim.suggestion && (
            <p style={{ color: 'var(--tnx-text-secondary)' }}>Suggestion: {dim.suggestion}</p>
          )}
        </div>
      ))}
    </div>
  );
}
