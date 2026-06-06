import { Loader2, Pin, Shuffle } from 'lucide-react';
import { useState } from 'react';
import axios from 'axios';
import { useProposal } from '../../context/ProposalContext.jsx';

const AXES = [
  ['population', 'Population'],
  ['exposure', 'Exposure'],
  ['comparator', 'Comparator'],
  ['outcome', 'Outcome'],
  ['timeframe', 'Timeframe']
];

const FLAG_STYLES = {
  novel: { bg: 'var(--tnx-success-bg)', text: 'var(--tnx-success-text)' },
  adjacent: { bg: 'var(--tnx-warn-bg)', text: 'var(--tnx-warn-text)' },
  high: { bg: 'var(--tnx-danger-bg)', text: 'var(--tnx-danger-text)' }
};

export function Step5_Pivot() {
  const { state, updateField, updatePico, setActiveStep } = useProposal();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  function toggleAxis(axis, mode) {
    const next = { ...state.pivotAxes };
    Object.keys(next).forEach((key) => {
      next[key] = { ...next[key], pinned: key === axis ? mode === 'pin' : next[key].pinned };
    });
    if (mode === 'pivot') {
      next[axis] = { ...next[axis], pinned: false };
    } else {
      next[axis] = { ...next[axis], pinned: true };
    }
    updateField('pivotAxes', next);
  }

  const pivotAxes = AXES.filter(([key]) => !state.pivotAxes[key]?.pinned).map(([key]) => key);

  async function generateVariants() {
    if (pivotAxes.length === 0) {
      setError('At least one axis must be set to PIVOT.');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const { data } = await axios.post('/api/pivot/generate', {
        pico: state.pico,
        pinnedAxes: AXES.filter(([k]) => state.pivotAxes[k]?.pinned).map(([k]) => k),
        pivotAxes,
        priorWork: state.priorWork,
        studyType: state.studyType
      });
      updateField('pivotCandidates', data.variants || []);
    } catch (err) {
      setError(err.response?.data?.detail || err.message || 'Pivot generation failed.');
    } finally {
      setLoading(false);
    }
  }

  function useVariant(variant) {
    if (variant?.spec) {
      updatePico(variant.spec);
      updateField('pivotCandidates', []);
      setActiveStep(3);
    }
  }

  return (
    <div>
      <h2 className="mb-1 text-lg font-semibold">Pivot Explorer</h2>
      <p className="mb-6 text-sm" style={{ color: 'var(--tnx-text-secondary)' }}>
        Pin what you care about and pivot saturated axes to find open research gaps. This step is optional.
      </p>

      <div
        className="mb-6 rounded-lg border p-4"
        style={{ background: 'var(--tnx-surface)', borderColor: 'var(--tnx-border)' }}
      >
        {AXES.map(([key, label]) => {
          const axis = state.pivotAxes[key] || { pinned: true };
          return (
            <div key={key} className="mb-3 flex items-center justify-between">
              <div>
                <div className="font-medium">{label}</div>
                <div className="text-sm" style={{ color: 'var(--tnx-text-secondary)' }}>
                  {state.pico[key] || '—'}
                </div>
              </div>
              <div className="flex gap-1">
                <button
                  type="button"
                  className="flex items-center gap-1 rounded px-3 py-1 text-xs font-medium"
                  style={{
                    background: axis.pinned ? 'var(--tnx-teal-light)' : 'var(--tnx-neutral-bg)',
                    color: axis.pinned ? 'var(--tnx-teal)' : 'var(--tnx-text-secondary)'
                  }}
                  onClick={() => toggleAxis(key, 'pin')}
                >
                  <Pin size={12} /> PIN
                </button>
                <button
                  type="button"
                  className="flex items-center gap-1 rounded px-3 py-1 text-xs font-medium"
                  style={{
                    background: !axis.pinned ? 'var(--tnx-blue-light)' : 'var(--tnx-neutral-bg)',
                    color: !axis.pinned ? 'var(--tnx-blue)' : 'var(--tnx-text-secondary)'
                  }}
                  onClick={() => toggleAxis(key, 'pivot')}
                >
                  <Shuffle size={12} /> PIVOT
                </button>
              </div>
            </div>
          );
        })}
      </div>

      <button
        type="button"
        className="mb-4 flex items-center gap-2 rounded px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
        style={{ background: 'var(--tnx-blue)' }}
        disabled={loading}
        onClick={generateVariants}
      >
        {loading ? <Loader2 size={16} className="animate-spin" /> : null}
        Generate variants
      </button>

      {error ? (
        <p className="mb-4 text-sm" style={{ color: 'var(--tnx-danger-text)' }}>
          {error}
        </p>
      ) : null}

      <div className="grid gap-4 md:grid-cols-2">
        {state.pivotCandidates.map((variant) => {
          const flag = FLAG_STYLES[variant.noveltyFlag] || FLAG_STYLES.adjacent;
          return (
            <div
              key={variant.id}
              className="rounded-lg border p-4"
              style={{ background: 'var(--tnx-surface)', borderColor: 'var(--tnx-border)' }}
            >
              <div className="mb-2 flex items-center justify-between">
                <h3 className="font-semibold">{variant.label}</h3>
                <span
                  className="rounded px-2 py-0.5 text-xs"
                  style={{ background: flag.bg, color: flag.text }}
                >
                  {variant.noveltyFlag}
                </span>
              </div>
              <p className="mb-3 text-sm" style={{ color: 'var(--tnx-text-secondary)' }}>
                {variant.rationale}
              </p>
              <button
                type="button"
                className="rounded px-4 py-1.5 text-sm font-medium text-white"
                style={{ background: 'var(--tnx-teal)' }}
                onClick={() => useVariant(variant)}
              >
                Use this variant
              </button>
            </div>
          );
        })}
      </div>

      <button
        type="button"
        className="mt-6 rounded px-6 py-2 text-sm"
        style={{ background: 'var(--tnx-neutral-bg)' }}
        onClick={() => setActiveStep(6)}
      >
        Skip to Methods
      </button>
    </div>
  );
}
