import { Loader2, Search } from 'lucide-react';
import { useState } from 'react';
import { useProposal } from '../../../context/ProposalContext.jsx';
import { ToolShell } from '../../shared/ToolShell.jsx';
import { apiClient } from '../../../utils/api.js';

export function TemplateStudyMatcher() {
  const { state, updateField, skipTool } = useProposal();
  const [loading, setLoading] = useState(false);
  const [candidates, setCandidates] = useState([]);

  const findTemplates = async () => {
    setLoading(true);
    try {
      const result = await apiClient.matchTemplate({
        pico: state.pico,
        studyType: state.studyType,
        therapeuticArea: state.therapeuticArea
      });
      setCandidates(result.candidates || []);
    } finally {
      setLoading(false);
    }
  };

  return (
    <ToolShell title="Template Study Matcher" description="Find a published TriNetX/RWE study as a methodological recipe.">
      <button type="button" onClick={findTemplates} disabled={loading} className="mb-4 inline-flex items-center gap-2 rounded px-3 py-2 text-[12px] font-medium" style={{ background: 'var(--tnx-blue)', color: 'var(--tnx-blue-text)' }}>
        {loading ? <Loader2 size={14} className="animate-spin" /> : <Search size={14} />}
        Find template study
      </button>
      <div className="space-y-2">
        {candidates.map((study) => (
          <button
            key={study.pmid || study.title}
            type="button"
            onClick={() => updateField('templateStudy', study)}
            className="w-full rounded border p-3 text-left text-[11px]"
            style={{
              borderColor: state.templateStudy?.title === study.title ? 'var(--tnx-blue)' : 'var(--tnx-border)',
              background: state.templateStudy?.title === study.title ? 'var(--tnx-blue-light)' : 'var(--tnx-surface)'
            }}
          >
            <p className="font-medium">{study.title} ({study.year})</p>
            <p className="mt-1" style={{ color: 'var(--tnx-text-secondary)' }}>{study.designSummary}</p>
            <p className="mt-1 text-[10px]" style={{ color: 'var(--tnx-text-muted)' }}>{study.matchRationale}</p>
          </button>
        ))}
      </div>
      <button type="button" onClick={() => skipTool('templateMatcher')} className="mt-4 rounded px-3 py-2 text-[11px]" style={{ background: 'var(--tnx-neutral-bg)' }}>
        Skip with acknowledgment
      </button>
    </ToolShell>
  );
}
