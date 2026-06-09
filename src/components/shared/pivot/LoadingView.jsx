export function LoadingView() {
  return (
    <div className="space-y-2 px-3 py-3" aria-busy="true" aria-label="Generating pivot suggestion">
      {[0, 1, 2].map((i) => (
        <div
          key={i}
          className="tnx-pivot-skeleton h-12 rounded"
          style={{ background: 'var(--tnx-neutral-bg)' }}
        />
      ))}
      <p className="text-center text-[10px]" style={{ color: 'var(--tnx-text-muted)' }}>
        Generating pivot suggestion…
      </p>
    </div>
  );
}
