import InputBlock from '../shared/InputBlock.jsx';
import StatusBadge from '../shared/StatusBadge.jsx';
import { useApp } from '../../context/AppContext.jsx';

const FIELDS = [
  { key: 'population', label: 'Population (P)' },
  { key: 'intervention', label: 'Intervention (I)' },
  { key: 'comparator', label: 'Comparator (C)' },
  { key: 'outcome', label: 'Outcome (O)' }
];

export default function PicoFields({ showAiBadge = false }) {
  const { state, dispatch } = useApp();
  const hasValues = FIELDS.some((f) => state.pico[f.key]?.trim());

  if (!hasValues && !showAiBadge) return null;

  return (
    <div className="screen-section">
      <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
        <div className="micro-label">PICO Elements</div>
        {showAiBadge && <StatusBadge variant="blue">AI pre-filled</StatusBadge>}
      </div>
      {FIELDS.map((field) => (
        <InputBlock
          key={field.key}
          label={field.label}
          icon="ti-target"
          htmlFor={`pico-${field.key}`}
        >
          <input
            id={`pico-${field.key}`}
            className="form-input"
            value={state.pico[field.key]}
            onChange={(e) =>
              dispatch({ type: 'SET_PICO', payload: { [field.key]: e.target.value } })
            }
          />
        </InputBlock>
      ))}
    </div>
  );
}
