import ContentCard from '../shared/ContentCard.jsx';
import StatusBadge from '../shared/StatusBadge.jsx';
import AgentStatus from '../shared/AgentStatus.jsx';
import { useApp } from '../../context/AppContext.jsx';

const SEVERITY_ORDER = { blocking: 0, critical: 1, improvable: 2 };

function criterionVariant(status) {
  if (status === 'pass') return 'green';
  if (status === 'auto-fail') return 'red';
  return 'amber';
}

function criterionIcon(status) {
  if (status === 'pass') return 'ti-check';
  if (status === 'auto-fail') return 'ti-x';
  return 'ti-alert-circle';
}

function severityVariant(severity) {
  if (severity === 'blocking') return 'red';
  if (severity === 'critical') return 'amber';
  return 'blue';
}

function sortCriteria(criteria) {
  if (!Array.isArray(criteria)) return [];
  return [...criteria].sort((a, b) => {
    const aFail = a?.status !== 'pass';
    const bFail = b?.status !== 'pass';
    if (aFail !== bFail) return aFail ? -1 : 1;
    if (aFail && bFail) {
      const sev =
        (SEVERITY_ORDER[a?.severity] ?? 9) - (SEVERITY_ORDER[b?.severity] ?? 9);
      if (sev !== 0) return sev;
    }
    return String(a?.id || '').localeCompare(String(b?.id || ''));
  });
}

function formatCriterionDetail(criterion) {
  const quote = criterion?.evidence?.quotes?.[0]?.text;
  if (typeof quote === 'string' && quote.trim()) return quote;
  const instruction = criterion?.revisionInstruction;
  if (typeof instruction === 'string' && instruction.trim()) return instruction;
  if (instruction != null) return String(instruction);
  return 'No evidence cited.';
}

export default function RubricPane({ agentMessage }) {
  const { state } = useApp();
  const { gradeResult, gradeStatus } = state;
  const breakdown = gradeResult?.severityBreakdown;
  const sortedCriteria = sortCriteria(gradeResult?.criteria || []);

  // #region agent log
  if (gradeResult) {
    fetch('http://127.0.0.1:7755/ingest/0c5d1790-428f-49b1-985a-586adafd85fb',{method:'POST',headers:{'Content-Type':'application/json','X-Debug-Session-Id':'a96557'},body:JSON.stringify({sessionId:'a96557',location:'RubricPane.jsx:render',message:'RubricPane grade render',data:{criteriaCount:sortedCriteria.length,hasBreakdown:!!breakdown,hasBlocking:!!breakdown?.blocking,criteriaMissingId:sortedCriteria.filter(c=>!c?.id).length},timestamp:Date.now(),hypothesisId:'H4',runId:'blank-page'})}).catch(()=>{});
  }
  // #endregion

  if (gradeStatus === 'idle' && !agentMessage) {
    return (
      <ContentCard icon="ti-check-list" title="Rubric" screenClass="screen-amber">
        Grading results will appear after proposal generation.
      </ContentCard>
    );
  }

  return (
    <div className="screen-section">
      <div className="section-header screen-amber">
        <div className="icon-well-sm screen-amber">
          <i className="ti ti-check-list" aria-hidden="true" />
        </div>
        <h3 style={{ fontSize: '15px', fontWeight: 500, margin: 0 }}>Rubric</h3>
      </div>

      <AgentStatus message={agentMessage} />

      {gradeResult && (
        <>
          {breakdown && (
            <div className="severity-summary">
              {(breakdown.blocking?.failures ?? 0) > 0 && (
                <StatusBadge variant="red">
                  {breakdown.blocking.failures} blocking
                </StatusBadge>
              )}
              {(breakdown.critical?.failures ?? 0) > 0 && (
                <StatusBadge variant="amber">
                  {breakdown.critical.failures} critical
                </StatusBadge>
              )}
              {(breakdown.improvable?.failures ?? 0) > 0 && (
                <StatusBadge variant="blue">
                  {breakdown.improvable.failures} improvable
                </StatusBadge>
              )}
            </div>
          )}

          {gradeResult.antiHaloAudit?.shouldReview && (
            <p className="anti-halo-note">
              Grading distribution flagged for review — some batch verdicts may be biased.
            </p>
          )}

          <div className="card-grid card-grid--1col">
            <ContentCard
              icon="ti-check-list"
              title="Universal Core"
              screenClass="screen-amber"
              tags={
                <StatusBadge
                  variant={gradeResult.universalCore?.status === 'pass' ? 'green' : 'amber'}
                >
                  {gradeResult.universalCore?.passCount}/{gradeResult.universalCore?.totalCount}
                </StatusBadge>
              }
            >
              <div className="micro-label">Universal criteria</div>
            </ContentCard>
            {gradeResult.tteModule && (
              <ContentCard
                icon="ti-check-list"
                title="TTE Module"
                screenClass="screen-amber"
                tags={
                  <StatusBadge
                    variant={gradeResult.tteModule?.status === 'pass' ? 'green' : 'amber'}
                  >
                    {gradeResult.tteModule?.passCount}/{gradeResult.tteModule?.totalCount}
                  </StatusBadge>
                }
              >
                <div className="micro-label">TTE-specific criteria</div>
              </ContentCard>
            )}
          </div>

          <div className="card-grid">
            {sortedCriteria.map((c) => (
              <ContentCard
                key={c.id}
                title={c.name || c.id}
                screenClass="screen-amber"
                tags={
                  <>
                    <StatusBadge
                      variant={criterionVariant(c.status)}
                      icon={criterionIcon(c.status)}
                    >
                      {c.status}
                    </StatusBadge>
                    {c.severity && (
                      <StatusBadge variant={severityVariant(c.severity)}>
                        {c.severity}
                      </StatusBadge>
                    )}
                  </>
                }
              >
                {c.confidence != null && (
                  <p className="confidence-note">
                    Confidence: {c.confidence}/5
                    {c.confidence <= 2 && (
                      <em> (low — keyword fallback or weak evidence)</em>
                    )}
                  </p>
                )}
                {formatCriterionDetail(c)}
              </ContentCard>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
