export function OptionCard({ option, selected, locked, onSelect, onCitationClick }) {
  const disabled = locked && !selected;

  return (
    <button
      type="button"
      onClick={() => !locked && onSelect(option.index)}
      disabled={disabled}
      className="w-full rounded border px-3 py-3 text-left transition-colors disabled:cursor-default"
      style={{
        borderColor: selected ? 'var(--tnx-teal)' : 'var(--tnx-border)',
        background: selected ? 'var(--tnx-teal-light)' : 'var(--tnx-surface)',
        opacity: disabled ? 0.5 : 1
      }}
      aria-pressed={selected}
    >
      <p className="text-[12px] font-medium" style={{ color: 'var(--tnx-text-primary)' }}>
        {option.label}
      </p>
      <p className="mt-1 text-[10px] leading-relaxed" style={{ color: 'var(--tnx-text-secondary)' }}>
        {option.justification}
      </p>
      {(option.citedPapers || []).length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1.5">
          {option.citedPapers.slice(0, 3).map((paper) => (
            <button
              key={paper.id || paper.pmid}
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onCitationClick(paper);
              }}
              className="rounded px-1.5 py-0.5 text-[9px] font-medium"
              style={{ background: 'var(--tnx-neutral-bg)', color: 'var(--tnx-teal)' }}
            >
              {paper.authors} {paper.year}
            </button>
          ))}
        </div>
      )}
    </button>
  );
}
