import { Loader2 } from 'lucide-react';
import { useState } from 'react';
import { useProposal } from '../../../context/ProposalContext.jsx';
import { ToolShell } from '../../shared/ToolShell.jsx';
import { MeasurabilityMatrix } from '../../shared/MeasurabilityMatrix.jsx';
import { apiClient } from '../../../utils/api.js';

const BOILERPLATE = [
  'EHR capture bias — outcomes may be under-coded in some networks',
  'Residual confounding despite PSM',
  'TriNetX network variability across HCOs',
  'Missing geographic and insurance data in federated EHR'
];

export function LimitationsGenerator() {
  const { state, updateField } = useProposal();
  const [loading, setLoading] = useState(false);

  const runAudit = async () => {
    setLoading(true);
    try {
      const pico = state.pico;
      const variables = [
        { name: pico.exposure, category: 'exposure' },
        { name: pico.comparator, category: 'comparator' },
        { name: pico.outcome, category: 'outcome' },
        ...state.confounders.map((c) => ({ name: c.variable, category: 'confounder' }))
      ].filter((v) => v.name);
      const result = await apiClient.assessMeasurability({ variables, studyType: state.studyType });
      updateField('measurability', result.assessments || []);
    } finally {
      setLoading(false);
    }
  };

  const onAction = (index, action) => {
    const next = [...state.measurability];
    if (action === 'proxy') next[index] = { ...next[index], proxy: 'Proxy variable added', capture: 'partial' };
    if (action === 'limitation') {
      next[index] = { ...next[index], flaggedAsLimitation: true };
      updateField('limitations', [...(state.limitations || []), `${next[index].variable}: ${next[index].rationale}`]);
    }
    updateField('measurability', next);
  };

  const toggleBoilerplate = (text) => {
    const limits = state.limitations || [];
    if (limits.includes(text)) updateField('limitations', limits.filter((l) => l !== text));
    else updateField('limitations', [...limits, text]);
  };

  return (
    <ToolShell title="Measurability Matrix + Limitations" description="Full EHR capture audit. Red rows must be resolved before drafting is complete.">
      <button type="button" onClick={runAudit} disabled={loading} className="mb-4 rounded px-3 py-2 text-[12px] font-medium" style={{ background: 'var(--tnx-blue)', color: 'var(--tnx-blue-text)' }}>
        {loading ? <Loader2 size={14} className="animate-spin" /> : 'Run measurability audit'}
      </button>
      <MeasurabilityMatrix rows={state.measurability || []} onAction={onAction} />
      <div className="mt-6">
        <p className="mb-2 text-[11px] font-medium">TriNetX-specific limitations</p>
        {BOILERPLATE.map((text) => (
          <label key={text} className="mb-2 flex items-start gap-2 text-[11px]">
            <input type="checkbox" checked={(state.limitations || []).includes(text)} onChange={() => toggleBoilerplate(text)} />
            {text}
          </label>
        ))}
      </div>
    </ToolShell>
  );
}
