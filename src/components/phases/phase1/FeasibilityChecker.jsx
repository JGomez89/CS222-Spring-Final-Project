import { Loader2, Sparkles } from 'lucide-react';
import { useState } from 'react';
import { useProposal } from '../../../context/ProposalContext.jsx';
import { ToolShell } from '../../shared/ToolShell.jsx';
import { apiClient } from '../../../utils/api.js';
import { adaptPicoFields } from '../../../utils/picoAdapter.js';
import { mergeFeasibilityCheck } from '../../../utils/projectIntelHelpers.js';

const STATUS_LABELS = {
  pass: { bg: 'var(--tnx-success-bg)', text: 'var(--tnx-success-text)', label: 'Pass' },
  warn: { bg: 'var(--tnx-warn-bg)', text: 'var(--tnx-warn-text)', label: 'Warning' },
  fail: { bg: 'var(--tnx-danger-bg)', text: 'var(--tnx-danger-text)', label: 'Fail' }
};

export function FeasibilityChecker() {
  const { state, updatePico, setProjectIntel } = useProposal();
  const [loading, setLoading] = useState(false);
  const [timeframeLoading, setTimeframeLoading] = useState(false);
  const [error, setError] = useState('');

  const feasibility = state.projectIntel?.checks?.feasibility;

  const generateTimeframe = async () => {
    if (!state.rawIdea.trim()) {
      setError('Add a research idea in the PICO step first.');
      return;
    }
    setTimeframeLoading(true);
    setError('');
    try {
      const result = await apiClient.extractPicoField({
        field: 'timeframe',
        rawIdea: state.rawIdea,
        studyType: state.studyType,
        therapeuticArea: state.therapeuticArea,
        pico: state.pico
      });
      updatePico({ timeframe: result.value || '' });
    } catch (err) {
      setError(err.message || 'Failed to generate timeframe');
    } finally {
      setTimeframeLoading(false);
    }
  };

  const runCheck = async () => {
    if (!String(state.pico?.timeframe || '').trim()) {
      setError('Set a follow-up timeframe before running the feasibility check.');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const pico = adaptPicoFields(state);
      const [codesRes, rarityRes] = await Promise.all([
        apiClient.panelCodeValidity({ outcome: pico.outcome, studyType: state.studyType, pico }),
        apiClient.panelRarity({ pico })
      ]);
      const check = mergeFeasibilityCheck({
        codeLayer: codesRes.layer,
        rarityLayer: rarityRes.layer,
        pico,
        trinetxPatientN: state.projectIntel.trinetxPatientN
      });
      setProjectIntel({ checks: { feasibility: check } });
    } catch (err) {
      setError(err.message || 'Feasibility check failed');
    } finally {
      setLoading(false);
    }
  };

  const style = STATUS_LABELS[feasibility?.status] || STATUS_LABELS.warn;
  const layers = feasibility?.layers || {};

  return (
    <ToolShell
      title="Feasibility Check"
      description="Define the follow-up timeframe (the T in PICO), then estimate whether the cohort is large enough for meaningful analysis."
      continueLabel="Continue to Template Matcher"
    >
      <section className="mb-6">
        <div className="mb-1 flex items-center justify-between gap-2">
          <label className="text-[12px] font-medium">Timeframe (T)</label>
          <button
            type="button"
            onClick={generateTimeframe}
            disabled={timeframeLoading || !state.rawIdea.trim()}
            className="inline-flex items-center gap-1 rounded px-2 py-1 text-[10px] disabled:opacity-50"
            style={{ background: 'var(--tnx-neutral-bg)', color: 'var(--tnx-text-secondary)' }}
          >
            {timeframeLoading ? <Loader2 size={11} className="animate-spin" /> : <Sparkles size={11} />}
            AI
          </button>
        </div>
        <textarea
          value={state.pico?.timeframe || ''}
          onChange={(e) => updatePico({ timeframe: e.target.value })}
          rows={2}
          className="w-full rounded border px-3 py-2 text-[12px]"
          style={{ borderColor: 'var(--tnx-border)' }}
          placeholder="Enter follow-up timeframe…"
        />
      </section>

      {error && (
        <p className="mb-4 text-[11px]" style={{ color: 'var(--tnx-danger-text)' }}>{error}</p>
      )}

      <button
        type="button"
        onClick={runCheck}
        disabled={loading || !String(state.pico?.timeframe || '').trim()}
        className="mb-4 rounded px-3 py-2 text-[12px] font-medium disabled:opacity-50"
        style={{ background: 'var(--tnx-blue)', color: 'var(--tnx-blue-text)' }}
      >
        {loading ? <Loader2 size={14} className="inline animate-spin" /> : 'Check feasibility'}
      </button>

      {feasibility && (
        <div className="rounded border p-4 space-y-3" style={{ borderColor: 'var(--tnx-border)' }}>
          <span className="rounded px-2 py-0.5 text-[10px] font-medium" style={{ background: style.bg, color: style.text }}>
            {style.label}
          </span>
          {layers.codeValidity && (
            <div className="text-[11px]">
              <p className="font-medium">Code validity: {layers.codeValidity.status}</p>
              <p>{layers.codeValidity.codeableAs || layers.codeValidity.issue}</p>
            </div>
          )}
          {layers.rarityEstimate && (
            <div className="text-[11px]">
              <p className="font-medium">Rarity: {layers.rarityEstimate.estimatedFrequency}</p>
              <p style={{ color: 'var(--tnx-text-secondary)' }}>{layers.rarityEstimate.rationale}</p>
            </div>
          )}
          {layers.trinetxPrompt && (
            <div className="text-[11px]">
              <p className="font-medium">TriNetX: {layers.trinetxPrompt.queryGuidance}</p>
            </div>
          )}
        </div>
      )}
    </ToolShell>
  );
}
