function formatScore(score) {
  return score == null ? '—' : String(score);
}

function DeltaBadge({ delta }) {
  if (delta == null) {
    return (
      <span
        className="rounded px-2 py-1 text-[10px] font-medium"
        style={{ background: 'var(--tnx-neutral-bg)', color: 'var(--tnx-text-muted)' }}
      >
        —
      </span>
    );
  }

  const positive = delta > 0;
  const negative = delta < 0;
  const label = delta > 0 ? `↑ +${delta}` : delta < 0 ? `↓ ${delta}` : '— 0';

  return (
    <span
      className="tnx-pivot-delta rounded px-2 py-1 text-[10px] font-semibold"
      style={{
        background: positive
          ? 'var(--tnx-success-bg)'
          : negative
            ? 'var(--tnx-danger-bg)'
            : 'var(--tnx-neutral-bg)',
        color: positive
          ? 'var(--tnx-success-text)'
          : negative
            ? 'var(--tnx-danger-text)'
            : 'var(--tnx-text-muted)'
      }}
    >
      {label}
    </span>
  );
}

export function NoveltyScoreComparison({ previewResult }) {
  const { currentScore, proposedScore, scoreDelta } = previewResult || {};

  return (
    <div className="flex items-center gap-2">
      <div
        className="flex-1 rounded border px-3 py-2 text-center"
        style={{ background: 'var(--tnx-neutral-bg)', borderColor: 'var(--tnx-border-light)' }}
        aria-label={`Current PICO novelty score: ${formatScore(currentScore)}`}
      >
        <p className="text-[9px] font-medium uppercase tracking-wide" style={{ color: 'var(--tnx-text-muted)' }}>
          Current PICO
        </p>
        <p className="text-[28px] leading-none" style={{ color: 'var(--tnx-text-secondary)' }}>
          {formatScore(currentScore)}
        </p>
      </div>

      <DeltaBadge delta={scoreDelta} />

      <div
        className="flex-1 rounded border px-3 py-2 text-center"
        style={{
          background: 'rgba(0, 163, 173, 0.08)',
          borderColor: 'rgba(0, 163, 173, 0.4)'
        }}
        aria-label={`Proposed pivot novelty score: ${formatScore(proposedScore)}`}
      >
        <p className="text-[9px] font-medium uppercase tracking-wide" style={{ color: 'var(--tnx-teal)' }}>
          Proposed pivot
        </p>
        <p className="text-[28px] font-semibold leading-none" style={{ color: 'var(--tnx-teal)' }}>
          {formatScore(proposedScore)}
        </p>
      </div>
    </div>
  );
}
