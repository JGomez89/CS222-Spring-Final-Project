import { useEffect } from 'react';
import { useProposal } from '../../../context/ProposalContext.jsx';
import { ToolShell } from '../../shared/ToolShell.jsx';
import { getStudyType } from '../../../data/studyTypes.js';

export function IndexEventBuilder() {
  const { state, updateField } = useProposal();
  const type = getStudyType(state.studyType);
  const needsWashout = type?.designTemplate?.newUserDesignRequired;

  useEffect(() => {
    if (!(state.followUp?.censoringConditions || []).length) {
      updateField('followUp', { ...state.followUp, censoringConditions: ['Death or disenrollment'] });
    }
  }, []);

  const updateIndex = (patch) => updateField('indexEvent', { ...state.indexEvent, ...patch });
  const updateFollowUp = (patch) => updateField('followUp', { ...state.followUp, ...patch });

  const addCensoring = () => {
    updateFollowUp({
      censoringConditions: [...(state.followUp?.censoringConditions || []), '']
    });
  };

  return (
    <ToolShell title="Index Event + Time Window" description="Define time-zero, washout, follow-up, and censoring to prevent immortal time bias.">
      <div className="space-y-3">
        <div>
          <label className="mb-1 block text-[11px] font-medium">Index event description</label>
          <input value={state.indexEvent?.description || ''} onChange={(e) => updateIndex({ description: e.target.value })} className="w-full rounded border px-3 py-2 text-[12px]" style={{ borderColor: 'var(--tnx-border)' }} />
        </div>
        <div>
          <label className="mb-1 block text-[11px] font-medium">Time-zero definition</label>
          <input value={state.indexEvent?.timeZero || ''} onChange={(e) => updateIndex({ timeZero: e.target.value })} className="w-full rounded border px-3 py-2 text-[12px]" style={{ borderColor: 'var(--tnx-border)' }} />
        </div>
        {needsWashout && (
          <div>
            <label className="mb-1 block text-[11px] font-medium">Washout period (months prior to index)</label>
            <input type="number" value={state.indexEvent?.washoutMonths ?? ''} onChange={(e) => updateIndex({ washoutMonths: Number(e.target.value) })} className="w-full rounded border px-3 py-2 text-[12px]" style={{ borderColor: 'var(--tnx-border)' }} />
          </div>
        )}
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="mb-1 block text-[11px] font-medium">Follow-up start (days after index)</label>
            <input type="number" value={state.followUp?.startDays ?? 1} onChange={(e) => updateFollowUp({ startDays: Number(e.target.value) })} className="w-full rounded border px-3 py-2 text-[12px]" style={{ borderColor: 'var(--tnx-border)' }} />
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-medium">Follow-up end (days after index)</label>
            <input type="number" value={state.followUp?.endDays ?? 365} onChange={(e) => updateFollowUp({ endDays: Number(e.target.value) })} className="w-full rounded border px-3 py-2 text-[12px]" style={{ borderColor: 'var(--tnx-border)' }} />
          </div>
        </div>
        <div>
          <label className="mb-1 block text-[11px] font-medium">Censoring conditions</label>
          {(state.followUp?.censoringConditions || []).map((cond, i) => (
            <input
              key={i}
              value={cond}
              onChange={(e) => {
                const next = [...state.followUp.censoringConditions];
                next[i] = e.target.value;
                updateFollowUp({ censoringConditions: next });
              }}
              className="mb-2 w-full rounded border px-3 py-2 text-[12px]"
              style={{ borderColor: 'var(--tnx-border)' }}
            />
          ))}
          <button type="button" onClick={addCensoring} className="text-[11px] underline" style={{ color: 'var(--tnx-text-link)' }}>+ Add censoring condition</button>
        </div>
      </div>
    </ToolShell>
  );
}
