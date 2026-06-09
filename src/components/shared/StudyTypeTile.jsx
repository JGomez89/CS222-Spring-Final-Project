export function StudyTypeTile({ type, selected, onSelect }) {
  const disabled = Boolean(type.comingSoon);

  return (
    <button
      type="button"
      onClick={() => !disabled && onSelect(type.id)}
      disabled={disabled}
      aria-pressed={selected}
      className={`tnx-study-type-tile text-left ${selected ? 'tnx-study-type-tile--selected' : 'tnx-study-type-tile--unselected'} ${disabled ? 'tnx-study-type-tile--disabled' : ''}`}
    >
      <div className="flex items-start justify-between gap-2">
        <p className="tnx-study-type-tile__title text-[12px] font-semibold leading-snug">{type.name}</p>
        {disabled && (
          <span className="tnx-study-type-tile__badge shrink-0">Coming soon</span>
        )}
      </div>

      <p className="tnx-study-type-tile__description mt-1.5 text-[11px] leading-relaxed">{type.description}</p>

      <p className="tnx-study-type-tile__function mt-3 text-[11px] font-medium">{type.trinetxFunction}</p>

      <p className="tnx-study-type-tile__meta mt-1 text-[11px] leading-relaxed">
        PSM: {type.psmRequired ? 'Required' : 'Optional'}
      </p>
      <p className="tnx-study-type-tile__meta mt-0.5 text-[11px] leading-relaxed">
        Default stat: {type.defaultStatistic}
      </p>
    </button>
  );
}
