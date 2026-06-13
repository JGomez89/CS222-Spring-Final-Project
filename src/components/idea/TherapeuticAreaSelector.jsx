import InputBlock from '../shared/InputBlock.jsx';
import StatusBadge from '../shared/StatusBadge.jsx';
import { THERAPEUTIC_AREAS } from '../../data/therapeuticAreas.js';
import { useApp } from '../../context/AppContext.jsx';

export default function TherapeuticAreaSelector({ showAiBadge = false }) {
  const { state, dispatch } = useApp();
  const { primary, secondary } = state.therapeuticArea;

  function setPrimary(value) {
    const next = { primary: value };
    if (secondary && secondary === value) {
      next.secondary = '';
    }
    dispatch({ type: 'SET_THERAPEUTIC_AREA', payload: next });
  }

  function setSecondary(value) {
    dispatch({ type: 'SET_THERAPEUTIC_AREA', payload: { secondary: value } });
  }

  const secondaryOptions = THERAPEUTIC_AREAS.filter((area) => area !== primary);

  return (
    <div className="screen-section">
      <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
        <div className="micro-label">Therapeutic Area</div>
        {showAiBadge && primary && (
          <StatusBadge variant="blue">AI suggested</StatusBadge>
        )}
      </div>
      <div className="therapeutic-area-grid">
        <InputBlock label="Primary (required)" icon="ti-stethoscope" htmlFor="ta-primary">
          <select
            id="ta-primary"
            className="form-select"
            value={primary}
            onChange={(e) => setPrimary(e.target.value)}
          >
            <option value="">Select primary area…</option>
            {THERAPEUTIC_AREAS.map((area) => (
              <option key={area} value={area}>
                {area}
              </option>
            ))}
          </select>
        </InputBlock>
        <InputBlock label="Secondary (optional)" icon="ti-stethoscope" htmlFor="ta-secondary">
          <select
            id="ta-secondary"
            className="form-select"
            value={secondary}
            onChange={(e) => setSecondary(e.target.value)}
            disabled={!primary}
          >
            <option value="">None</option>
            {secondaryOptions.map((area) => (
              <option key={area} value={area}>
                {area}
              </option>
            ))}
          </select>
        </InputBlock>
      </div>
    </div>
  );
}
