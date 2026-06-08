import { Loader2 } from 'lucide-react';
import { useState } from 'react';
import { useProposal } from '../../../context/ProposalContext.jsx';
import { ToolShell } from '../../shared/ToolShell.jsx';
import { BinaryBadge } from '../../shared/BinaryBadge.jsx';
import { apiClient } from '../../../utils/api.js';
import { assembleProposalText } from '../../../utils/proposalText.js';
import { adaptPicoFields } from '../../../utils/picoAdapter.js';

export function RubricGrader() {
  const { state, setProjectIntel, setActivePhase } = useProposal();
  const [loading, setLoading] = useState(false);

  const rubric = state.projectIntel?.checks?.rubric;
  const grades = rubric?.grades || [];

  const grade = async () => {
    setLoading(true);
    try {
      const proposalText = assembleProposalText(state);
      const result = await apiClient.panelRubric({
        proposalText,
        studyType: state.studyType,
        pico: adaptPicoFields(state)
      });
      setProjectIntel({ checks: { rubric: result.check } });
    } finally {
      setLoading(false);
    }
  };

  const passed = rubric?.status === 'pass';
  const passCount = grades.filter((g) => g.verdict === 'yes').length;
  const total = grades.length;

  return (
    <ToolShell title="Study-Type Rubric Grader" description="Binary yes/no criteria. Auto-fail items block Phase 4 regardless of total score.">
      <button type="button" onClick={grade} disabled={loading} className="mb-4 rounded px-3 py-2 text-[12px] font-medium" style={{ background: 'var(--tnx-blue)', color: 'var(--tnx-blue-text)' }}>
        {loading ? <Loader2 size={14} className="animate-spin" /> : 'Grade proposal'}
      </button>
      {total > 0 && (
        <p className="mb-4 text-[12px] font-medium">
          {passCount} / {total} passed
          {rubric?.autoFailsTriggered?.length > 0 && (
            <button type="button" onClick={() => setActivePhase(2)} className="ml-3 text-[11px] underline" style={{ color: 'var(--tnx-text-link)' }}>
              Return to Phase 2 for revision
            </button>
          )}
        </p>
      )}
      {rubric?.autoFailsTriggered?.length > 0 && (
        <p className="mb-3 text-[11px]" style={{ color: 'var(--tnx-danger-text)' }}>
          Auto-fails: {rubric.autoFailsTriggered.join(', ')}
        </p>
      )}
      <div className="space-y-2">
        {grades.map((row, i) => {
          const isAutoFail = rubric?.autoFailsTriggered?.some((id) => row.criterion?.includes(id)) && row.verdict === 'no';
          return (
            <div
              key={i}
              className="rounded border p-3 text-[11px]"
              style={{
                borderColor: isAutoFail ? 'var(--tnx-danger-border)' : 'var(--tnx-border)',
                borderWidth: isAutoFail ? 2 : 1
              }}
            >
              <div className="flex items-start justify-between gap-2">
                <p className="font-medium">{row.criterion}</p>
                <BinaryBadge verdict={row.verdict} />
              </div>
              <p className="mt-1" style={{ color: 'var(--tnx-text-secondary)' }}>{row.evidence}</p>
              {row.verdict === 'no' && row.suggestion && (
                <p className="mt-1" style={{ color: 'var(--tnx-warn-text)' }}>Fix: {row.suggestion}</p>
              )}
            </div>
          );
        })}
        {(rubric?.revisionInstructions || []).map((r) => (
          <p key={r.criterionId} className="text-[10px]" style={{ color: 'var(--tnx-warn-text)' }}>{r.correction}</p>
        ))}
      </div>
      {passed && total > 0 && (
        <p className="mt-3 text-[11px] font-medium" style={{ color: 'var(--tnx-success-text)' }}>Rubric passed — Phase 4 unlocked.</p>
      )}
    </ToolShell>
  );
}
