import { Loader2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useProposal } from '../../../context/ProposalContext.jsx';
import { ToolShell } from '../../shared/ToolShell.jsx';
import { apiClient } from '../../../utils/api.js';

const TYPES = ['confounder', 'mediator', 'modifier'];

export function ConfounderClassifier() {
  const { state, updateField } = useProposal();
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!(state.confounders || []).length) {
      updateField('confounders', [
        { variable: 'Age', type: 'confounder', rationale: '' },
        { variable: 'Sex', type: 'confounder', rationale: '' },
        { variable: 'Charlson comorbidity index', type: 'confounder', rationale: '' },
        { variable: 'Baseline antihypertensive use', type: 'confounder', rationale: '' }
      ]);
    }
  }, []);

  const classify = async () => {
    setLoading(true);
    try {
      const result = await apiClient.classifyConfounders({
        pico: state.pico,
        studyType: state.studyType,
        therapeuticArea: state.therapeuticArea,
        variableList: state.confounders.map((c) => c.variable).filter(Boolean)
      });
      updateField('confounders', result.classifications || []);
    } finally {
      setLoading(false);
    }
  };

  const addVariable = () => {
    updateField('confounders', [...(state.confounders || []), { variable: '', type: 'confounder', rationale: '' }]);
  };

  const updateVar = (index, patch) => {
    const next = [...state.confounders];
    next[index] = { ...next[index], ...patch };
    updateField('confounders', next);
  };

  return (
    <ToolShell title="Confounder / Mediator Classifier" description="Distinguish confounders (PSM), mediators (exclude), and effect modifiers (stratify).">
      <button type="button" onClick={classify} disabled={loading} className="mb-4 rounded px-3 py-2 text-[12px] font-medium" style={{ background: 'var(--tnx-blue)', color: 'var(--tnx-blue-text)' }}>
        {loading ? <Loader2 size={14} className="animate-spin" /> : 'Auto-classify with AI'}
      </button>
      <div className="space-y-3">
        {(state.confounders || []).map((row, i) => (
          <div key={i} className="rounded border p-3" style={{ borderColor: 'var(--tnx-border)' }}>
            <input value={row.variable} onChange={(e) => updateVar(i, { variable: e.target.value })} placeholder="Variable name" className="mb-2 w-full rounded border px-2 py-1 text-[12px]" style={{ borderColor: 'var(--tnx-border-light)' }} />
            <div className="mb-2 flex gap-2">
              {TYPES.map((t) => (
                <button key={t} type="button" onClick={() => updateVar(i, { type: t })} className="rounded px-2 py-1 text-[10px] capitalize" style={{ background: row.type === t ? 'var(--tnx-blue-light)' : 'var(--tnx-neutral-bg)' }}>{t}</button>
              ))}
            </div>
            <input value={row.rationale || ''} onChange={(e) => updateVar(i, { rationale: e.target.value })} placeholder="Rationale" className="w-full rounded border px-2 py-1 text-[11px]" style={{ borderColor: 'var(--tnx-border-light)' }} />
          </div>
        ))}
      </div>
      <button type="button" onClick={addVariable} className="mt-3 text-[11px] underline" style={{ color: 'var(--tnx-text-link)' }}>+ Add variable</button>
    </ToolShell>
  );
}
