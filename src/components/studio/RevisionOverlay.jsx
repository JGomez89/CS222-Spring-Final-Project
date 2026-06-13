import ContentCard from '../shared/ContentCard.jsx';
import StatusBadge from '../shared/StatusBadge.jsx';
import { useApp } from '../../context/AppContext.jsx';
import { applyRevision, gradeProposal, planRevisions } from '../../utils/api.js';

export default function RevisionOverlay({ onRegrade }) {
  const { state, dispatch } = useApp();
  const { revisionPlan, iterationCount, gradeResult } = state;

  const budgetExhausted = iterationCount >= 3;
  const canRevise = gradeResult && !gradeResult.advancement && !budgetExhausted;

  async function handleAccept(span) {
    try {
      const result = await applyRevision({
        proposalText: state.proposalText,
        span,
        action: 'accept'
      });
      dispatch({ type: 'SET_PROPOSAL_TEXT', payload: result.proposalText });
      dispatch({ type: 'INCREMENT_ITERATION' });
      dispatch({ type: 'RESET_REVISION_PLAN' });
      if (onRegrade) await onRegrade(result.proposalText);
    } catch (error) {
      console.error(error);
    }
  }

  async function handleReject(span) {
    const remaining = revisionPlan.filter((s) => s.id !== span.id);
    dispatch({ type: 'SET_REVISION_PLAN', payload: remaining });
  }

  async function handlePlanRevisions() {
    try {
      const result = await planRevisions({
        proposalText: state.proposalText,
        gradeResult: state.gradeResult,
        sentenceBank: state.sentenceBank,
        pico: state.pico
      });
      dispatch({ type: 'SET_REVISION_PLAN', payload: result.revisionPlan || [] });
    } catch (error) {
      console.error(error);
    }
  }

  if (!gradeResult || gradeResult.advancement) return null;

  return (
    <div className="screen-section">
      <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
        <StatusBadge variant="amber" icon="ti-edit">Revision Loop</StatusBadge>
        <span className="micro-label">Iteration {iterationCount} of 3</span>
      </div>

      {budgetExhausted && (
        <ContentCard icon="ti-alert-circle" title="Iteration budget exhausted" screenClass="screen-amber">
          Maximum revision iterations reached. Manual editing or re-grade still available.
        </ContentCard>
      )}

      {canRevise && revisionPlan.length === 0 && (
        <button className="btn-secondary" onClick={handlePlanRevisions}>
          <i className="ti ti-edit" aria-hidden="true" />
          Plan Revisions
        </button>
      )}

      {revisionPlan.map((span) => (
        <ContentCard
          key={span.id}
          icon="ti-edit"
          title={span.criterionName || `Criterion ${span.criterionId}`}
          screenClass="screen-amber"
          tags={
            <>
              <StatusBadge variant="amber">Pending</StatusBadge>
              {span.severity && (
                <StatusBadge
                  variant={
                    span.severity === 'blocking'
                      ? 'red'
                      : span.severity === 'critical'
                        ? 'amber'
                        : 'blue'
                  }
                >
                  {span.severity}
                </StatusBadge>
              )}
            </>
          }
        >
          <div className="revision-span">{span.originalText}</div>
          <p style={{ marginTop: '0.35rem' }}>{span.revisionInstruction}</p>
          <div className="revision-controls">
            <button className="accept" onClick={() => handleAccept(span)}>
              <i className="ti ti-check" aria-hidden="true" /> Accept
            </button>
            <button className="reject" onClick={() => handleReject(span)}>
              <i className="ti ti-x" aria-hidden="true" /> Reject
            </button>
          </div>
        </ContentCard>
      ))}
    </div>
  );
}
