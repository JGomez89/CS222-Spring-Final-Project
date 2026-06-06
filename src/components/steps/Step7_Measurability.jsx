import { Loader2, Search } from 'lucide-react';
import { useState } from 'react';
import axios from 'axios';
import { useProposal } from '../../context/ProposalContext.jsx';
import { StepGate } from '../shared/StepGate.jsx';

const CAPTURE_STYLES = {
  well: { bg: 'var(--tnx-success-bg)', text: 'var(--tnx-success-text)', label: 'Well captured' },
  partial: { bg: 'var(--tnx-warn-bg)', text: 'var(--tnx-warn-text)', label: 'Partial' },
  poor: { bg: 'var(--tnx-danger-bg)', text: 'var(--tnx-danger-text)', label: 'Poorly/not captured' }
};

export function Step7_Measurability() {
  const { state, updateField, markStepComplete, setActiveStep, canAdvance } = useProposal();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  function buildVariables() {
    const variables = [];
    state.cohortA.codes.forEach((c) =>
      variables.push({ name: `Exposure: ${c.label}`, code: c.code, codeSystem: c.system, category: 'exposure' })
    );
    state.cohortB.codes.forEach((c) =>
      variables.push({ name: `Comparator: ${c.label}`, code: c.code, codeSystem: c.system, category: 'comparator' })
    );
    if (state.outcomes.primary) {
      variables.push({
        name: `Primary outcome: ${state.outcomes.primary.description}`,
        code: state.outcomes.primary.code,
        codeSystem: 'ICD-10-CM',
        category: 'outcome'
      });
    }
    if (state.indexEvent.description) {
      variables.push({
        name: `Index event: ${state.indexEvent.description}`,
        code: state.indexEvent.code,
        codeSystem: 'ICD-10-CM',
        category: 'index'
      });
    }
    state.psmCovariates.forEach((c) =>
      variables.push({
        name: `Covariate: ${c.name || c}`,
        code: '',
        codeSystem: c.codeType || 'Demographics',
        category: 'covariate'
      })
    );
    return variables;
  }

  async function runAssessment() {
    setLoading(true);
    setError('');
    try {
      const { data } = await axios.post('/api/measurability/assess', {
        variables: buildVariables(),
        studyType: state.studyType
      });
      const assessments = (data.assessments || []).map((row) => ({
        ...row,
        proxy: '',
        flaggedAsLimitation: false,
        action: null
      }));
      updateField('measurability', assessments);
      updateField(
        'limitations',
        assessments.filter((r) => r.capture === 'poor').map((r) => r.variable)
      );
    } catch (err) {
      setError(err.response?.data?.detail || err.message || 'Assessment failed.');
    } finally {
      setLoading(false);
    }
  }

  function updateRow(index, patch) {
    const next = state.measurability.map((row, i) => (i === index ? { ...row, ...patch } : row));
    updateField('measurability', next);
    updateField(
      'limitations',
      next.filter((r) => r.capture === 'poor' && r.flaggedAsLimitation).map((r) => r.variable)
    );
  }

  function handleContinue() {
    if (!canAdvance(7)) return;
    markStepComplete(7, 'Measurability assessed');
    setActiveStep(8);
  }

  return (
    <div>
      <h2 className="mb-1 text-lg font-semibold">Measurability Matrix</h2>
      <p className="mb-6 text-sm" style={{ color: 'var(--tnx-text-secondary)' }}>
        Audit every study variable for EHR capture quality. No fabricated cohort counts.
      </p>

      <button
        type="button"
        className="mb-6 flex items-center gap-2 rounded px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
        style={{ background: 'var(--tnx-blue)' }}
        disabled={loading}
        onClick={runAssessment}
      >
        {loading ? <Loader2 size={16} className="animate-spin" /> : <Search size={16} />}
        Run measurability assessment
      </button>

      {error ? (
        <p className="mb-4 text-sm" style={{ color: 'var(--tnx-danger-text)' }}>
          {error}
        </p>
      ) : null}

      {state.measurability.length > 0 ? (
        <div className="overflow-x-auto rounded-lg border" style={{ borderColor: 'var(--tnx-border)' }}>
          <table className="w-full text-sm" style={{ background: 'var(--tnx-surface)' }}>
            <thead>
              <tr style={{ background: 'var(--tnx-group-header)' }}>
                <th className="px-3 py-2 text-left font-medium">Variable</th>
                <th className="px-3 py-2 text-left font-medium">Category</th>
                <th className="px-3 py-2 text-left font-medium">Capture</th>
                <th className="px-3 py-2 text-left font-medium">Rationale</th>
                <th className="px-3 py-2 text-left font-medium">Action</th>
              </tr>
            </thead>
            <tbody>
              {state.measurability.map((row, index) => {
                const style = CAPTURE_STYLES[row.capture] || CAPTURE_STYLES.partial;
                const needsAction = row.capture === 'poor' || row.capture === 'partial';
                return (
                  <tr key={index} className="border-t" style={{ borderColor: 'var(--tnx-border-light)' }}>
                    <td className="px-3 py-2">{row.variable}</td>
                    <td className="px-3 py-2" style={{ color: 'var(--tnx-text-secondary)' }}>
                      {row.category}
                    </td>
                    <td className="px-3 py-2">
                      <span
                        className="rounded px-2 py-0.5 text-xs font-medium"
                        style={{ background: style.bg, color: style.text }}
                      >
                        {style.label}
                      </span>
                    </td>
                    <td className="px-3 py-2 text-xs" style={{ color: 'var(--tnx-text-secondary)' }}>
                      {row.rationale}
                    </td>
                    <td className="px-3 py-2">
                      {needsAction ? (
                        <div className="flex flex-wrap gap-1">
                          <button
                            type="button"
                            className="rounded px-2 py-0.5 text-xs"
                            style={{ background: 'var(--tnx-blue-light)', color: 'var(--tnx-blue)' }}
                            onClick={() => {
                              const proxy = prompt('Enter proxy strategy:');
                              if (proxy) updateRow(index, { proxy, action: 'proxy' });
                            }}
                          >
                            Add proxy
                          </button>
                          <button
                            type="button"
                            className="rounded px-2 py-0.5 text-xs"
                            style={{ background: 'var(--tnx-warn-bg)', color: 'var(--tnx-warn-text)' }}
                            onClick={() =>
                              updateRow(index, { flaggedAsLimitation: true, action: 'limitation' })
                            }
                          >
                            Flag limitation
                          </button>
                          <button
                            type="button"
                            className="rounded px-2 py-0.5 text-xs"
                            style={{ background: 'var(--tnx-neutral-bg)' }}
                            onClick={() => updateRow(index, { action: 'override' })}
                          >
                            Override
                          </button>
                        </div>
                      ) : (
                        '—'
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : null}

      <StepGate
        canAdvance={canAdvance(7)}
        message="Run assessment and resolve all poorly-captured variables before continuing."
      >
        <button
          type="button"
          className="mt-6 rounded px-6 py-2 text-sm font-semibold text-white disabled:opacity-50"
          style={{ background: 'var(--tnx-blue)' }}
          disabled={!canAdvance(7)}
          onClick={handleContinue}
        >
          Continue
        </button>
      </StepGate>
    </div>
  );
}
