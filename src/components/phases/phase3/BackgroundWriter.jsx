import { Loader2, Sparkles } from 'lucide-react';
import { useState } from 'react';
import { useProposal } from '../../../context/ProposalContext.jsx';
import { ToolShell } from '../../shared/ToolShell.jsx';
import { ProsCons } from '../../shared/ProsCons.jsx';
import { apiClient } from '../../../utils/api.js';
import { formatGapStatement } from '../../../utils/gapStatement.js';

export function BackgroundWriter() {
  const { state, updateField, dismissConcern } = useProposal();
  const [loading, setLoading] = useState(false);
  const section = state.draft?.sections?.significance || {};
  const concerns = state.draft?.concerns?.significance || section.concerns || [];

  const generate = async () => {
    setLoading(true);
    try {
      const result = await apiClient.generateBackground({
        pico: state.pico,
        gapStatement: formatGapStatement(state.gap),
        templateStudy: state.templateStudy,
        priorWork: state.projectIntel?.checks?.novelty?.priorWork || [],
        therapeuticArea: state.therapeuticArea
      });
      updateField('draft', {
        ...state.draft,
        sections: { ...state.draft.sections, significance: { title: 'Significance & Motivation', content: result.content } },
        concerns: { ...state.draft.concerns, significance: result.concerns || [] }
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <ToolShell title="Background + Significance Writer" description="Clinical burden, what is known, and the gap this study fills.">
      <button type="button" onClick={generate} disabled={loading} className="mb-4 inline-flex items-center gap-2 rounded px-3 py-2 text-[12px] font-medium" style={{ background: 'var(--tnx-blue)', color: 'var(--tnx-blue-text)' }}>
        {loading ? <Loader2 size={14} className="animate-spin" /> : <Sparkles size={14} />}
        Generate background
      </button>
      <textarea
        value={section.content || ''}
        onChange={(e) => updateField('draft', { ...state.draft, sections: { ...state.draft.sections, significance: { ...section, content: e.target.value } } })}
        rows={12}
        className="w-full rounded border px-3 py-2 text-[12px]"
        style={{ borderColor: 'var(--tnx-border)' }}
      />
      <p className="mt-1 text-[10px]" style={{ color: 'var(--tnx-text-muted)' }}>{(section.content || '').split(/\s+/).filter(Boolean).length} words</p>
      <ProsCons concerns={concerns} sectionKey="significance" onDismiss={dismissConcern} />
    </ToolShell>
  );
}
