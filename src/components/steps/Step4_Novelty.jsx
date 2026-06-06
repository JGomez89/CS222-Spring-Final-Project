import { ExternalLink, Loader2, Search } from 'lucide-react';
import { useState } from 'react';
import axios from 'axios';
import { useProposal } from '../../context/ProposalContext.jsx';
import { StepGate } from '../shared/StepGate.jsx';

const FLAG_STYLES = {
  high: { bg: 'var(--tnx-danger-bg)', text: 'var(--tnx-danger-text)', label: 'High overlap' },
  adjacent: { bg: 'var(--tnx-warn-bg)', text: 'var(--tnx-warn-text)', label: 'Adjacent' },
  novel: { bg: 'var(--tnx-success-bg)', text: 'var(--tnx-success-text)', label: 'Novel space' }
};

export function Step4_Novelty() {
  const { state, updateField, markStepComplete, setActiveStep, canAdvance } = useProposal();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function runNoveltyCheck() {
    setLoading(true);
    setError('');
    try {
      const { data } = await axios.post('/api/novelty/check', {
        pico: state.pico,
        studyType: state.studyType,
        therapeuticArea: state.therapeuticArea
      });
      updateField('priorWork', data.priorWork || []);
      updateField('gapStatement', data.gapStatement || '');
      updateField('noveltyFlag', data.noveltyFlag || null);
      updateField('noveltyAcknowledged', false);
    } catch (err) {
      setError(err.response?.data?.detail || err.message || 'Novelty check failed.');
    } finally {
      setLoading(false);
    }
  }

  function handleContinue() {
    if (!canAdvance(4)) return;
    markStepComplete(4, 'Novelty check complete');
    setActiveStep(6);
  }

  const flagStyle = FLAG_STYLES[state.noveltyFlag] || FLAG_STYLES.adjacent;

  return (
    <div>
      <h2 className="mb-1 text-lg font-semibold">Novelty Check</h2>
      <p className="mb-6 text-sm" style={{ color: 'var(--tnx-text-secondary)' }}>
        Retrieve closest existing studies and write a differentiation gap statement.
      </p>

      <button
        type="button"
        className="mb-6 flex items-center gap-2 rounded px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
        style={{ background: 'var(--tnx-blue)' }}
        disabled={loading}
        onClick={runNoveltyCheck}
      >
        {loading ? <Loader2 size={16} className="animate-spin" /> : <Search size={16} />}
        {loading ? 'Searching PubMed and TriNetX publication database...' : 'Run novelty check'}
      </button>

      {error ? (
        <p className="mb-4 text-sm" style={{ color: 'var(--tnx-danger-text)' }}>
          {error}
        </p>
      ) : null}

      {state.priorWork.length > 0 ? (
        <div className="space-y-4">
          {state.noveltyFlag ? (
            <span
              className="inline-block rounded px-3 py-1 text-sm font-medium"
              style={{ background: flagStyle.bg, color: flagStyle.text }}
            >
              {flagStyle.label}
            </span>
          ) : null}

          <div
            className="rounded-lg border p-4"
            style={{ background: 'var(--tnx-surface)', borderColor: 'var(--tnx-border)' }}
          >
            <h3 className="mb-3 font-semibold">Closest prior studies</h3>
            {state.priorWork.map((study, i) => (
              <div key={i} className="mb-3 border-b pb-3 last:mb-0 last:border-0" style={{ borderColor: 'var(--tnx-border-light)' }}>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-medium">{study.title}</div>
                    <div className="text-xs" style={{ color: 'var(--tnx-text-secondary)' }}>
                      {study.year} · {study.closeness}
                    </div>
                  </div>
                  {study.pmid ? (
                    <a
                      href={`https://pubmed.ncbi.nlm.nih.gov/${study.pmid}/`}
                      target="_blank"
                      rel="noreferrer"
                      className="flex items-center gap-1 text-xs"
                      style={{ color: 'var(--tnx-text-link)' }}
                    >
                      PMID {study.pmid} <ExternalLink size={12} />
                    </a>
                  ) : null}
                </div>
                <p className="mt-1 text-sm" style={{ color: 'var(--tnx-text-secondary)' }}>
                  {study.summary}
                </p>
              </div>
            ))}
          </div>

          <label className="block text-sm font-medium">Gap statement</label>
          <textarea
            className="mb-4 w-full rounded border p-3 text-sm"
            style={{ borderColor: 'var(--tnx-border)' }}
            rows={4}
            value={state.gapStatement}
            onChange={(e) => updateField('gapStatement', e.target.value)}
          />

          <label className="mb-4 flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={state.noveltyAcknowledged}
              onChange={(e) => updateField('noveltyAcknowledged', e.target.checked)}
            />
            I acknowledge the novelty assessment and wish to proceed.
          </label>

          {state.noveltyFlag === 'high' ? (
            <button
              type="button"
              className="mb-4 rounded px-4 py-2 text-sm font-semibold"
              style={{ background: 'var(--tnx-yellow)', color: 'var(--tnx-yellow-text)' }}
              onClick={() => setActiveStep(5)}
            >
              Enter Pivot mode →
            </button>
          ) : null}
        </div>
      ) : null}

      <StepGate
        canAdvance={canAdvance(4)}
        message="Run novelty check and acknowledge results before continuing."
      >
        <button
          type="button"
          className="mt-4 rounded px-6 py-2 text-sm font-semibold text-white disabled:opacity-50"
          style={{ background: 'var(--tnx-blue)' }}
          disabled={!canAdvance(4)}
          onClick={handleContinue}
        >
          Continue to Methods
        </button>
      </StepGate>
    </div>
  );
}
