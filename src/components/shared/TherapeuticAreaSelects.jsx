import {
  THERAPEUTIC_AREA_NONE,
  THERAPEUTIC_AREA_PLACEHOLDER,
  THERAPEUTIC_AREAS
} from '../../data/therapeuticAreas.js';

const selectStyle = {
  borderColor: 'var(--tnx-border)',
  background: 'var(--tnx-surface)',
  color: 'var(--tnx-text-primary)'
};

export function TherapeuticAreaSelects({ primary, secondary, onPrimaryChange, onSecondaryChange }) {
  const secondaryOptions = THERAPEUTIC_AREAS.filter((area) => area !== primary);

  return (
    <div
      className="mb-6 grid grid-cols-1 gap-4 rounded-lg border p-4 md:grid-cols-2"
      style={{ background: 'var(--tnx-surface)', borderColor: 'var(--tnx-border)' }}
    >
      <div>
        <label className="mb-2 block text-sm font-medium" htmlFor="therapeutic-area-primary">
          Primary Therapeutic Area
          <span style={{ color: 'var(--tnx-danger-text)' }}> *</span>
        </label>
        <select
          id="therapeutic-area-primary"
          className="w-full rounded border px-3 py-2 text-sm"
          style={selectStyle}
          value={primary || THERAPEUTIC_AREA_NONE}
          onChange={(e) => {
            const value = e.target.value;
            onPrimaryChange(value);
            if (value && value === secondary) {
              onSecondaryChange(THERAPEUTIC_AREA_NONE);
            }
          }}
        >
          <option value={THERAPEUTIC_AREA_NONE}>{THERAPEUTIC_AREA_PLACEHOLDER}</option>
          {THERAPEUTIC_AREAS.map((area) => (
            <option key={area} value={area}>
              {area}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label className="mb-2 block text-sm font-medium" htmlFor="therapeutic-area-secondary">
          Secondary Therapeutic Area
          <span className="ml-1 text-xs font-normal" style={{ color: 'var(--tnx-text-muted)' }}>
            (optional)
          </span>
        </label>
        <select
          id="therapeutic-area-secondary"
          className="w-full rounded border px-3 py-2 text-sm"
          style={selectStyle}
          value={secondary || THERAPEUTIC_AREA_NONE}
          onChange={(e) => onSecondaryChange(e.target.value)}
          disabled={!primary}
        >
          <option value={THERAPEUTIC_AREA_NONE}>None</option>
          {secondaryOptions.map((area) => (
            <option key={area} value={area}>
              {area}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
}
