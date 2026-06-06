const CHIP_STYLES = {
  ATC: { bg: 'var(--tnx-chip-atc-bg)', text: 'var(--tnx-chip-atc-text)' },
  RxNorm: { bg: 'var(--tnx-chip-rxnorm-bg)', text: 'var(--tnx-chip-rxnorm-text)' },
  'ICD-10-CM': { bg: 'var(--tnx-chip-icd-bg)', text: 'var(--tnx-chip-icd-text)' },
  ICD10: { bg: 'var(--tnx-chip-icd-bg)', text: 'var(--tnx-chip-icd-text)' },
  CPT: { bg: 'var(--tnx-chip-cpt-bg)', text: 'var(--tnx-chip-cpt-text)' },
  LOINC: { bg: 'var(--tnx-chip-loinc-bg)', text: 'var(--tnx-chip-loinc-text)' }
};

export function CodeChip({ system, code, label, patientCount, showOr }) {
  const style = CHIP_STYLES[system] || CHIP_STYLES.ATC;

  return (
    <div>
      {showOr ? (
        <div className="my-1 flex justify-center">
          <span
            className="rounded px-2 py-0.5 text-xs font-semibold text-white"
            style={{ background: 'var(--tnx-chip-or-bg)' }}
          >
            OR
          </span>
        </div>
      ) : null}
      <div
        className="flex items-center gap-2 rounded border px-3 py-2"
        style={{ borderColor: 'var(--tnx-border)', background: 'var(--tnx-surface)' }}
      >
        <span
          className="rounded px-1.5 py-0.5 text-xs font-medium"
          style={{ background: style.bg, color: style.text }}
        >
          {system}
        </span>
        <span className="mono text-sm font-medium">{code}</span>
        <span className="flex-1 text-sm" style={{ color: 'var(--tnx-text-secondary)' }}>
          {label}
        </span>
        {patientCount != null ? (
          <span className="text-sm" style={{ color: 'var(--tnx-text-secondary)' }}>
            {Number(patientCount).toLocaleString()}
          </span>
        ) : null}
      </div>
    </div>
  );
}
