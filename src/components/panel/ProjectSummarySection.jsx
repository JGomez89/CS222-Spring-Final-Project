const SEGMENT_STYLE = {
  ok: { color: 'var(--tnx-text-primary)' },
  warn: { background: 'var(--tnx-warn-bg)', color: 'var(--tnx-warn-text)' },
  missing: { background: 'var(--tnx-danger-bg)', color: 'var(--tnx-danger-text)' }
};

const SPECIFICITY_PILL = {
  specific: {
    background: 'var(--tnx-teal)',
    color: '#FFFFFF',
    border: '1px solid var(--tnx-teal)'
  },
  moderate: {
    background: 'transparent',
    color: 'var(--tnx-text-muted)',
    border: '1px solid var(--tnx-text-muted)'
  },
  vague: {
    background: 'transparent',
    color: 'var(--tnx-warn-text)',
    border: '1px solid var(--tnx-warn-border)'
  }
};

const SOURCE_LABELS = {
  population: 'P',
  intervention: 'I',
  comparator: 'C',
  outcome: 'O',
  studyType: 'Design',
  connector: ''
};

function SourcePill({ seg }) {
  const label = SOURCE_LABELS[seg.source];
  if (!label) return null;

  const isInline = seg.status === 'warn' || seg.status === 'missing';
  if (isInline) {
    return (
      <sup
        className="ml-0.5 text-[8px] font-medium"
        style={{
          color: seg.status === 'warn' ? 'var(--tnx-warn-text)' : 'var(--tnx-danger-text)'
        }}
      >
        {label}{seg.status === 'warn' ? '⚠' : '✗'}
      </sup>
    );
  }

  const specStyle = seg.specificityLevel ? SPECIFICITY_PILL[seg.specificityLevel] : null;
  if (specStyle) {
    return (
      <sup
        className="ml-0.5 inline-flex items-center rounded px-0.5 text-[7px] font-semibold"
        style={specStyle}
      >
        {label}
      </sup>
    );
  }

  return (
    <sup
      className="ml-0.5 text-[8px] font-medium"
      style={{ color: 'var(--tnx-teal)' }}
    >
      {label}✓
    </sup>
  );
}

export function AnnotatedDescription({ segments = [] }) {
  if (!segments.length) {
    return (
      <p className="text-[11px] italic" style={{ color: 'var(--tnx-text-muted)' }}>
        Summary will appear once PICO fields are filled.
      </p>
    );
  }

  return (
    <p className="text-[11px] leading-relaxed">
      {segments.map((seg, i) => {
        const style = SEGMENT_STYLE[seg.status] || SEGMENT_STYLE.ok;
        const isInline = seg.status === 'warn' || seg.status === 'missing';
        return (
          <span key={i}>
            <span
              className={isInline ? 'rounded px-0.5' : ''}
              style={isInline ? style : { color: style.color }}
            >
              {seg.text}
            </span>
            <SourcePill seg={seg} />
          </span>
        );
      })}
    </p>
  );
}

export function ProjectSummarySection({ summary, onTitleChange }) {
  const segments = summary?.description?.segments || [];

  return (
    <section className="border-b px-3 py-3" style={{ borderColor: 'var(--tnx-border)' }}>
      <h3 className="mb-2 text-[10px] font-semibold uppercase tracking-wide" style={{ color: 'var(--tnx-text-muted)' }}>
        Project Summary
      </h3>
      {summary?.isStale && (
        <p className="mb-2 rounded px-2 py-1 text-[10px]" style={{ background: 'var(--tnx-warn-bg)', color: 'var(--tnx-warn-text)' }}>
          Summary may be stale — PICO changed since last generation.
        </p>
      )}
      <input
        type="text"
        value={summary?.workingTitle || ''}
        onChange={(e) => onTitleChange?.(e.target.value)}
        placeholder="Working title…"
        className="mb-2 w-full rounded border px-2 py-1 text-[12px] font-medium"
        style={{ borderColor: 'var(--tnx-border)' }}
      />
      <AnnotatedDescription segments={segments} />
    </section>
  );
}
