import { Download } from 'lucide-react';
import { useProposal } from '../../../context/ProposalContext.jsx';
import { ToolShell } from '../../shared/ToolShell.jsx';
import { ProsCons } from '../../shared/ProsCons.jsx';
import { buildProposalSections, SECTION_ORDER } from '../../../utils/proposalText.js';

export function ProposalAssembler() {
  const { state, updateField, dismissConcern } = useProposal();

  const ensureSections = () => {
    const sections = buildProposalSections(state);
    updateField('draft', { ...state.draft, sections: { ...sections, ...state.draft.sections } });
  };

  const sections = state.draft?.sections || {};
  const totalWords = Object.values(sections).reduce((sum, s) => sum + (s.content || '').split(/\s+/).filter(Boolean).length, 0);
  const rubricPassed = state.projectIntel?.checks?.rubric?.advancement === true;

  const downloadMd = () => {
    const md = Object.values(sections).map((s) => `## ${s.title}\n\n${s.content || ''}`).join('\n\n');
    const blob = new Blob([md], { type: 'text/markdown' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'proposal.md';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <ToolShell title="Proposal Assembler" description="Combine sections into a 2–3 page structured document. Rubric pass required for Phase 4." continueLabel={rubricPassed ? 'Proceed to Phase 4' : 'Continue'}>
      <div className="mb-4 flex gap-2">
        <button type="button" onClick={ensureSections} className="rounded px-3 py-2 text-[11px]" style={{ background: 'var(--tnx-neutral-bg)' }}>Refresh sections</button>
        <button type="button" onClick={downloadMd} className="inline-flex items-center gap-1 rounded px-3 py-2 text-[11px] font-medium" style={{ background: 'var(--tnx-yellow)', color: 'var(--tnx-yellow-text)' }}>
          <Download size={12} /> Download MD
        </button>
      </div>
      <p className="mb-4 text-[11px]" style={{ color: 'var(--tnx-text-muted)' }}>{totalWords} words · ~{Math.ceil(totalWords / 300)} pages</p>
      <div className="space-y-4">
        {SECTION_ORDER.filter((key) => sections[key]).map((key) => (
          <details key={key} open className="rounded border" style={{ borderColor: 'var(--tnx-border)' }}>
            <summary className="cursor-pointer px-3 py-2 text-[12px] font-medium">{sections[key].title}</summary>
            <textarea
              value={sections[key].content || ''}
              onChange={(e) => updateField('draft', { ...state.draft, sections: { ...sections, [key]: { ...sections[key], content: e.target.value } } })}
              rows={4}
              className="w-full border-t px-3 py-2 text-[11px]"
              style={{ borderColor: 'var(--tnx-border-light)' }}
            />
            <div className="px-3 pb-2">
              <ProsCons concerns={state.draft?.concerns?.[key] || []} sectionKey={key} onDismiss={dismissConcern} />
            </div>
          </details>
        ))}
      </div>
    </ToolShell>
  );
}
