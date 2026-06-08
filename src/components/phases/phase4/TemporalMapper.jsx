import { useEffect } from 'react';
import { useProposal } from '../../../context/ProposalContext.jsx';
import { ToolShell } from '../../shared/ToolShell.jsx';

export function TemporalMapper() {
  const { state, updateField } = useProposal();

  useEffect(() => {
    const washout = state.indexEvent?.washoutMonths;
    const relationships = [
      washout != null && `Washout: no exposure codes in ${washout} months before index`,
      `Index date: ${state.indexEvent?.timeZero || 'first qualifying code'}`,
      `Follow-up: day ${state.followUp?.startDays || 1} to day ${state.followUp?.endDays || 365} after index`,
      ...(state.followUp?.censoringConditions || []).map((c) => `Censor at: ${c}`)
    ].filter(Boolean);
    updateField('temporalMap', { relationships, copyPaste: relationships.map((r) => `"${r}"`).join('\n') });
  }, [state.indexEvent, state.followUp]);

  const map = state.temporalMap || {};

  return (
    <ToolShell title="Temporal Relationship Mapper" description="Map index events and time windows to TriNetX relationship logic.">
      <div className="mb-4 rounded border p-4" style={{ borderColor: 'var(--tnx-border)' }}>
        <div className="flex items-center justify-between text-[10px]" style={{ color: 'var(--tnx-text-muted)' }}>
          <span>Washout lookback</span>
          <span>Index</span>
          <span>Follow-up</span>
          <span>Censor</span>
        </div>
        <div className="mt-2 h-2 rounded-full" style={{ background: 'linear-gradient(to right, var(--ws-design-bg), var(--tnx-teal-light), var(--ws-proposal-bg), var(--tnx-warn-bg))' }} />
      </div>
      <ul className="space-y-2 text-[11px]">
        {(map.relationships || []).map((r, i) => (
          <li key={i} className="rounded border px-3 py-2 mono" style={{ borderColor: 'var(--tnx-border-light)' }}>{r}</li>
        ))}
      </ul>
      <textarea readOnly value={map.copyPaste || ''} rows={4} className="mt-4 w-full rounded border px-3 py-2 text-[11px] mono" style={{ borderColor: 'var(--tnx-border)' }} />
    </ToolShell>
  );
}
