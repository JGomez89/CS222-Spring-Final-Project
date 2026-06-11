import { Loader2 } from 'lucide-react';
import { useState } from 'react';
import { useProposal } from '../../../context/ProposalContext.jsx';
import { ToolShell } from '../../shared/ToolShell.jsx';
import { BinaryBadge } from '../../shared/BinaryBadge.jsx';
import { apiClient } from '../../../utils/api.js';
import { assembleProposalText } from '../../../utils/proposalText.js';
import { adaptPicoFields } from '../../../utils/picoAdapter.js';
import { getRubricCriterionName } from '../../../data/rubricCriteriaNames.js';

export function RubricGrader() {
  const { state, setProjectIntel, setActivePhase } = useProposal();
  const [loading, setLoading] = useState(false);

  const rubric = state.projectIntel?.checks?.rubric;
  const criteria = rubric?.criteria || [];

  const grade = async () => {
    setLoading(true);
    try {
      const proposalText = assembleProposalText(state);
      const result = await apiClient.panelRubric({
        proposalText,
        studyType: state.studyType,
        pico: adaptPicoFields(state)
      });
      setProjectIntel({ checks: { rubric: result } });
    } finally {
      setLoading(false);
    }
  };

  const passed = rubric?.advancement === true;
  const universal = rubric?.universalCore;
  const tte = rubric?.tteModule;
  const passLabel = universal
    ? `${universal.passCount}/${universal.totalCount} universal${tte ? `, ${tte.passCount}/${tte.totalCount} TTE` : ''}`
    : '';

  return (
    <ToolShell title="Study-Type Rubric Grader" description="Binary yes/no criteria. Auto-fail items block Phase 4 regardless of total score.">
      <button type="button" onClick={grade} disabled={loading} className="mb-4 rounded px-3 py-2 text-[12px] font-medium" style={{ background: 'var(--tnx-blue)', color: 'var(--tnx-blue-text)' }}>
        {loading ? <Loader2 size={14} className="animate-spin" /> : 'Grade proposal'}
      </button>
      {criteria.length > 0 && (
        <p className="mb-4 text-[12px] font-medium">
          {passLabel} passed
          {rubric?.autoFails?.length > 0 && (
            <button type="button" onClick={() => setActivePhase(2)} className="ml-3 text-[11px] underline" style={{ color: 'var(--tnx-text-link)' }}>
              Return to Phase 2 for revision
            </button>
          )}
        </p>
      )}
      {rubric?.autoFails?.length > 0 && (
        <p className="mb-3 text-[11px]" style={{ color: 'var(--tnx-danger-text)' }}>
          Auto-fails: {rubric.autoFails.join(', ')}
        </p>
      )}
      <div className="space-y-2">
        {criteria.map((row) => {
          const isAutoFail = row.status === 'auto-fail';
          const verdict = row.status === 'pass' ? 'yes' : 'no';
          const evidence = row.evidence?.boundaryJustification || row.evidence?.quotes?.[0]?.text || '';
          return (
            <div
              key={row.id}
              className="rounded border p-3 text-[11px]"
              style={{
                borderColor: isAutoFail ? 'var(--tnx-danger-border)' : 'var(--tnx-border)',
                borderWidth: isAutoFail ? 2 : 1
              }}
            >
              <div className="flex items-start justify-between gap-2">
                <p className="font-medium">
                  <span className="text-[10px] font-normal" style={{ color: 'var(--tnx-text-muted)' }}>{row.id}</span>
                  {' '}
                  {getRubricCriterionName(row.id)}
                </p>
                <BinaryBadge verdict={verdict} />
              </div>
              <p className="mt-1" style={{ color: 'var(--tnx-text-secondary)' }}>{evidence}</p>
              {row.status !== 'pass' && row.revisionInstruction && (
                <p className="mt-1" style={{ color: 'var(--tnx-warn-text)' }}>Fix: {row.revisionInstruction}</p>
              )}
            </div>
          );
        })}
      </div>
      {passed && criteria.length > 0 && (
        <p className="mt-3 text-[11px] font-medium" style={{ color: 'var(--tnx-success-text)' }}>Rubric passed — Phase 4 unlocked.</p>
      )}
    </ToolShell>
  );
}
