import { Download } from 'lucide-react';
import { useProposal } from '../../../context/ProposalContext.jsx';
import { ToolShell } from '../../shared/ToolShell.jsx';
import { formatTherapeuticAreaLabel } from '../../../data/therapeuticAreas.js';
import { formatGapStatement } from '../../../utils/gapStatement.js';

export function MentorCheckpoint() {
  const { state, updateField } = useProposal();
  const pico = state.pico;

  const summary = [
    `Therapeutic area: ${formatTherapeuticAreaLabel(state.therapeuticArea.primary, state.therapeuticArea.secondary)}`,
    `Study type: ${state.studyType}`,
    `PICO: P=${pico.population}; I=${pico.exposure}; C=${pico.comparator}; O=${pico.outcome}; T=${pico.timeframe}`,
    `Gap:\n${formatGapStatement(state.gap)}`,
    `Feasibility: ${state.projectIntel?.checks?.feasibility?.status || 'Not assessed'}`,
    `Template study: ${state.templateStudy?.title || 'None selected'}`,
    `Index event: ${state.indexEvent?.description}`,
    `Mentor checkpoint required before Phase 3.`
  ].join('\n\n');

  const downloadSummary = () => {
    const blob = new Blob([summary], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'concept-summary.txt';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <ToolShell title="Mentor Checkpoint" description="Required pause — Phase 3 is locked until mentor review is acknowledged.">
      <div className="rounded border p-4 text-[12px] whitespace-pre-wrap leading-relaxed" style={{ borderColor: 'var(--tnx-border)', background: 'var(--tnx-neutral-bg)' }}>
        {summary}
      </div>
      <button type="button" onClick={downloadSummary} className="mt-4 inline-flex items-center gap-2 rounded px-3 py-2 text-[12px] font-medium" style={{ background: 'var(--tnx-blue)', color: 'var(--tnx-blue-text)' }}>
        <Download size={14} /> Download concept summary
      </button>
      <div className="mt-4 space-y-2">
        <input
          value={state.mentorCheckpoint?.mentorName || ''}
          onChange={(e) => updateField('mentorCheckpoint', { ...state.mentorCheckpoint, mentorName: e.target.value })}
          placeholder="Mentor name (optional)"
          className="w-full rounded border px-3 py-2 text-[12px]"
          style={{ borderColor: 'var(--tnx-border)' }}
        />
        <label className="flex items-center gap-2 text-[12px] font-medium">
          <input
            type="checkbox"
            checked={state.mentorCheckpoint?.acknowledged || false}
            onChange={(e) => updateField('mentorCheckpoint', { ...state.mentorCheckpoint, acknowledged: e.target.checked })}
          />
          Mark as reviewed by mentor (required to unlock Phase 3)
        </label>
      </div>
    </ToolShell>
  );
}
