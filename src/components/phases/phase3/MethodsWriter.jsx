import { Loader2, Sparkles } from 'lucide-react';
import { useState } from 'react';
import { useProposal } from '../../../context/ProposalContext.jsx';
import { ToolShell } from '../../shared/ToolShell.jsx';
import { ProsCons } from '../../shared/ProsCons.jsx';
import { apiClient } from '../../../utils/api.js';

export function MethodsWriter() {
  const { state, updateField, dismissConcern } = useProposal();
  const [loading, setLoading] = useState(false);
  const section = state.draft?.sections?.methods || {};
  const concerns = state.draft?.concerns?.methods || [];

  const generate = async () => {
    setLoading(true);
    try {
      const result = await apiClient.generateMethods({
        studyType: state.studyType,
        pico: state.pico,
        cohortDefinitions: { cohortA: state.cohortA, cohortB: state.cohortB },
        indexEvent: state.indexEvent,
        outcomes: { primary: state.pico.outcome },
        psmCovariates: state.confounders.filter((c) => c.type === 'confounder'),
        designTemplate: state.designTemplate
      });
      updateField('draft', {
        ...state.draft,
        sections: { ...state.draft.sections, methods: { title: 'Methods', content: result.content } },
        concerns: { ...state.draft.concerns, methods: result.concerns || [] }
      });
    } finally {
      setLoading(false);
    }
  };

  const wordCount = (section.content || '').split(/\s+/).filter(Boolean).length;
  const totalWords = Object.values(state.draft?.sections || {}).reduce((sum, s) => sum + (s.content || '').split(/\s+/).filter(Boolean).length, 0);
  const methodsPct = totalWords ? Math.round((wordCount / totalWords) * 100) : 0;

  return (
    <ToolShell title="Approach / Methods Writer" description="Study design, cohorts, index event, outcomes, and analysis — no ICD codes in proposal text.">
      <button type="button" onClick={generate} disabled={loading} className="mb-4 inline-flex items-center gap-2 rounded px-3 py-2 text-[12px] font-medium" style={{ background: 'var(--tnx-blue)', color: 'var(--tnx-blue-text)' }}>
        {loading ? <Loader2 size={14} className="animate-spin" /> : <Sparkles size={14} />}
        Generate methods
      </button>
      <textarea
        value={section.content || ''}
        onChange={(e) => updateField('draft', { ...state.draft, sections: { ...state.draft.sections, methods: { ...section, content: e.target.value } } })}
        rows={12}
        className="w-full rounded border px-3 py-2 text-[12px]"
        style={{ borderColor: 'var(--tnx-border)' }}
      />
      <p className="mt-1 text-[10px]" style={{ color: methodsPct > 50 ? 'var(--tnx-danger-text)' : 'var(--tnx-text-muted)' }}>
        {wordCount} words · {methodsPct}% of proposal {methodsPct > 50 ? '(exceeds 50% limit)' : ''}
      </p>
      <ProsCons concerns={concerns} sectionKey="methods" onDismiss={dismissConcern} />
    </ToolShell>
  );
}
