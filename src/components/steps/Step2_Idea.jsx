import { Loader2, Sparkles } from 'lucide-react';
import { useState } from 'react';
import axios from 'axios';
import { useProposal } from '../../context/ProposalContext.jsx';
import { applyPicoExtractResult } from '../../utils/applyPicoExtract.js';
import { StepGate } from '../shared/StepGate.jsx';
import { TherapeuticAreaSelects } from '../shared/TherapeuticAreaSelects.jsx';

const PICO_FIELDS = [
  ['population', 'Population'],
  ['exposure', 'Intervention / Exposure'],
  ['comparator', 'Comparator'],
  ['outcome', 'Outcome'],
  ['timeframe', 'Timeframe']
];

const EMPTY_THERAPEUTIC_AREA = { primary: '', secondary: '' };

export function Step2_Idea() {
  const {
    state,
    updateField,
    updatePico,
    updateTherapeuticArea,
    markStepComplete,
    setActiveStep,
    canAdvance
  } = useProposal();

  const therapeuticArea = state.therapeuticArea ?? EMPTY_THERAPEUTIC_AREA;

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [warnings, setWarnings] = useState([]);
  const [areaSuggested, setAreaSuggested] = useState(false);

  async function extractPico() {
    if (!state.rawIdea.trim()) return;
    setLoading(true);
    setError('');
    setAreaSuggested(false);
    try {
      const { data } = await axios.post('/api/pico/extract', {
        studyType: state.studyType,
        therapeuticArea,
        rawIdea: state.rawIdea
      });

      const hadPrimary = Boolean(therapeuticArea.primary);
      const apiWarnings = applyPicoExtractResult(data, { updatePico, updateTherapeuticArea });
      setWarnings(apiWarnings);
      if (data.therapeuticArea?.primary && !hadPrimary) setAreaSuggested(true);
    } catch (err) {
      setError(err.response?.data?.detail || err.message || 'PICO extraction failed.');
    } finally {
      setLoading(false);
    }
  }

  function handleContinue() {
    if (!canAdvance(2)) return;
    markStepComplete(2, 'Research idea and PICO complete');
    setActiveStep(3);
  }

  return (
    <div>
      <h2 className="mb-1 text-lg font-semibold">Research Idea</h2>
      <p className="mb-6 text-sm" style={{ color: 'var(--tnx-text-secondary)' }}>
        Describe your project in plain language. Therapeutic area and PICO can be inferred from your
        description — confirm or edit below.
      </p>

      <label className="mb-2 block text-sm font-medium">Research idea</label>
      <textarea
        className="mb-4 w-full rounded border p-3 text-sm"
        style={{ borderColor: 'var(--tnx-border)', minHeight: '120px' }}
        rows={5}
        value={state.rawIdea}
        onChange={(e) => {
          updateField('rawIdea', e.target.value);
          setAreaSuggested(false);
        }}
        placeholder="Example: Compare GLP-1 agonists vs DPP-4 inhibitors for cardiovascular outcomes in adults with type 2 diabetes..."
      />

      <TherapeuticAreaSelects
        primary={therapeuticArea.primary}
        secondary={therapeuticArea.secondary}
        onPrimaryChange={(primary) => {
          updateTherapeuticArea({ primary });
          setAreaSuggested(false);
        }}
        onSecondaryChange={(secondary) => {
          updateTherapeuticArea({ secondary });
          setAreaSuggested(false);
        }}
      />

      {areaSuggested ? (
        <p className="mb-4 text-xs" style={{ color: 'var(--tnx-text-teal)' }}>
          Therapeutic area suggested from your project description. Adjust the dropdowns if needed.
        </p>
      ) : null}

      <button
        type="button"
        className="mb-6 flex items-center gap-2 rounded px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
        style={{ background: 'var(--tnx-blue)' }}
        disabled={!state.rawIdea.trim() || loading}
        onClick={extractPico}
      >
        {loading ? <Loader2 size={16} className="animate-spin" /> : <Sparkles size={16} />}
        Extract PICO & suggest therapeutic area
      </button>

      {error ? (
        <p className="mb-4 text-sm" style={{ color: 'var(--tnx-danger-text)' }}>
          {error}
        </p>
      ) : null}

      {warnings.length > 0 ? (
        <div
          className="mb-4 rounded border p-3 text-sm"
          style={{ background: 'var(--tnx-warn-bg)', borderColor: 'var(--tnx-warn-border)' }}
        >
          {warnings.map((w, i) => (
            <div key={i}>{w}</div>
          ))}
        </div>
      ) : null}

      <StepGate
        canAdvance={canAdvance(2)}
        message="Select a primary therapeutic area and complete all five PICO fields before continuing."
      >
        <div
          className="rounded-lg border p-4"
          style={{ background: 'var(--tnx-surface)', borderColor: 'var(--tnx-border)' }}
        >
          <h3 className="mb-4 font-semibold">PICO</h3>
          <div className="grid gap-4 md:grid-cols-2">
            {PICO_FIELDS.map(([key, label]) => (
              <label key={key} className="block text-sm">
                <span className="mb-1 block font-medium">{label}</span>
                <input
                  className="w-full rounded border px-3 py-2 text-sm"
                  style={{ borderColor: 'var(--tnx-border)' }}
                  value={state.pico[key]}
                  onChange={(e) => updatePico({ [key]: e.target.value })}
                />
              </label>
            ))}
          </div>
        </div>

        <button
          type="button"
          className="mt-6 rounded px-6 py-2 text-sm font-semibold text-white disabled:opacity-50"
          style={{ background: 'var(--tnx-blue)' }}
          disabled={!canAdvance(2)}
          onClick={handleContinue}
        >
          Continue
        </button>
      </StepGate>
    </div>
  );
}
