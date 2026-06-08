import { Loader2, Sparkles } from 'lucide-react';
import { useState } from 'react';
import { useProposal } from '../../../context/ProposalContext.jsx';
import { ToolShell } from '../../shared/ToolShell.jsx';
import { apiClient } from '../../../utils/api.js';
import { formatGapStatement } from '../../../utils/gapStatement.js';

export function BroaderImpactWriter() {
  const { state, updateField, skipTool } = useProposal();
  const [loading, setLoading] = useState(false);
  const [include, setInclude] = useState(true);

  const generate = async () => {
    setLoading(true);
    try {
      const result = await apiClient.generateBroaderImpact({
        pico: state.pico,
        studyType: state.studyType,
        therapeuticArea: state.therapeuticArea,
        gapStatement: formatGapStatement(state.gap)
      });
      updateField('draft', {
        ...state.draft,
        sections: { ...state.draft.sections, broaderImpact: { title: 'Broader Impacts', content: result.content } }
      });
    } finally {
      setLoading(false);
    }
  };

  if (!include) {
    return (
      <ToolShell title="Broader Impact Writer (Optional)">
        <button type="button" onClick={() => { skipTool('broaderImpactWriter'); setInclude(false); }} className="rounded px-3 py-2 text-[12px]" style={{ background: 'var(--tnx-neutral-bg)' }}>
          Section excluded — continue
        </button>
      </ToolShell>
    );
  }

  return (
    <ToolShell title="Broader Impact Writer (Optional)" description="If hypothesis confirmed, what changes clinically?">
      <label className="mb-4 flex items-center gap-2 text-[12px]">
        <input type="checkbox" checked={include} onChange={(e) => { setInclude(e.target.checked); if (!e.target.checked) skipTool('broaderImpactWriter'); }} />
        Include broader impact section
      </label>
      <button type="button" onClick={generate} disabled={loading} className="mb-4 inline-flex items-center gap-2 rounded px-3 py-2 text-[12px] font-medium" style={{ background: 'var(--tnx-blue)', color: 'var(--tnx-blue-text)' }}>
        {loading ? <Loader2 size={14} className="animate-spin" /> : <Sparkles size={14} />}
        Generate broader impact
      </button>
      <textarea
        value={state.draft?.sections?.broaderImpact?.content || ''}
        onChange={(e) => updateField('draft', { ...state.draft, sections: { ...state.draft.sections, broaderImpact: { title: 'Broader Impacts', content: e.target.value } } })}
        rows={6}
        className="w-full rounded border px-3 py-2 text-[12px]"
        style={{ borderColor: 'var(--tnx-border)' }}
      />
    </ToolShell>
  );
}
