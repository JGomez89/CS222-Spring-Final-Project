const SYSTEM_STYLES = {
  ATC: { bg: 'var(--tnx-chip-atc-bg)', text: 'var(--tnx-chip-atc-text)' },
  RxNorm: { bg: 'var(--tnx-chip-rxnorm-bg)', text: 'var(--tnx-chip-rxnorm-text)' },
  'ICD-10-CM': { bg: 'var(--tnx-chip-icd-bg)', text: 'var(--tnx-chip-icd-text)' },
  CPT: { bg: 'var(--tnx-chip-cpt-bg)', text: 'var(--tnx-chip-cpt-text)' },
  LOINC: { bg: 'var(--tnx-chip-loinc-bg)', text: 'var(--tnx-chip-loinc-text)' }
};

export function CodeChip({ code, system, label, captureQuality }) {
  const style = SYSTEM_STYLES[system] || SYSTEM_STYLES['ICD-10-CM'];
  return (
    <div
      className="flex items-center gap-2 rounded border px-2 py-1.5 text-[11px]"
      style={{ borderColor: 'var(--tnx-border)', background: 'var(--tnx-surface)' }}
    >
      <span className="rounded px-1.5 py-0.5 text-[9px] font-medium" style={{ background: style.bg, color: style.text }}>
        {system}
      </span>
      <span className="mono font-medium" style={{ color: 'var(--tnx-text-primary)' }}>{code}</span>
      <span className="flex-1" style={{ color: 'var(--tnx-text-secondary)' }}>{label}</span>
      {captureQuality && (
        <span className="text-[10px]" style={{ color: 'var(--tnx-text-muted)' }}>{captureQuality}</span>
      )}
    </div>
  );
}

export function OrConnector() {
  return (
    <span
      className="inline-flex rounded px-2 py-0.5 text-[10px] font-medium"
      style={{ background: 'var(--tnx-chip-or-bg)', color: 'var(--tnx-chip-or-text)' }}
    >
      OR
    </span>
  );
}
