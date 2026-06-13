import { useState } from 'react';
import ContentCard from '../shared/ContentCard.jsx';
import StatusBadge from '../shared/StatusBadge.jsx';
import AgentStatus from '../shared/AgentStatus.jsx';
import NoveltyActivityLog from './NoveltyActivityLog.jsx';
import { useApp } from '../../context/AppContext.jsx';

function RetrievedPaperList({ papers }) {
  const [open, setOpen] = useState(false);
  if (!papers?.length) return null;

  return (
    <div className="input-block" style={{ marginTop: '0.35rem' }}>
      <button
        className="paper-list-toggle"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
      >
        <span className="paper-list-toggle-label">
          <i className="ti ti-books" aria-hidden="true" />
          Retrieved Papers
          <span className="pill-tag">{papers.length}</span>
        </span>
        <i className={`ti ${open ? 'ti-chevron-up' : 'ti-chevron-down'}`} aria-hidden="true" />
      </button>
      {open && (
        <div className="paper-list">
          {papers.map((p, i) => (
            <a
              key={p.pmid || i}
              href={p.url}
              target="_blank"
              rel="noopener noreferrer"
              className="paper-list-item"
            >
              <div className="paper-list-title">{p.title}</div>
              <div className="paper-list-meta">
                {p.authors && <span>{p.authors}</span>}
                {p.year && <span>· {p.year}</span>}
                {p.journal && <span>· {p.journal}</span>}
                {p.tier && (
                  <span className={`paper-tier-badge paper-tier-badge--${p.tier}`}>
                    {p.tier === 'tier1' ? 'Tier 1' : 'Tier 2'}
                  </span>
                )}
              </div>
            </a>
          ))}
        </div>
      )}
    </div>
  );
}

export default function NoveltyResult({ agentMessage, activityLog = [] }) {
  const { state } = useApp();
  const { novelty } = state;

  if (novelty.status === 'idle' && !agentMessage && !activityLog.length) return null;

  const paperCount = novelty.supportingPmids?.length || 0;
  const showPreSaturationWarning =
    novelty.status === 'loading' && novelty.preLLMSaturationFlag;

  return (
    <div className="screen-section">
      <AgentStatus message={agentMessage} />
      {novelty.status === 'loading' && <NoveltyActivityLog entries={activityLog} />}
      {showPreSaturationWarning && (
        <div style={{ marginBottom: '0.5rem' }}>
          <StatusBadge variant="amber" icon="ti-alert-circle">
            High retrieval density — topic may be saturated
          </StatusBadge>
        </div>
      )}
      {novelty.status === 'done' && (
        <ContentCard
          icon="ti-search"
          title="Novelty Validation"
          screenClass="screen-teal"
          tags={
            <>
              <span className="pill-tag">{paperCount} papers</span>
              {novelty.noveltyScore && (
                <StatusBadge variant="blue">{novelty.noveltyScore} novelty</StatusBadge>
              )}
              {novelty.saturationFlag && (
                <StatusBadge variant="amber" icon="ti-alert-circle">
                  Saturated
                </StatusBadge>
              )}
            </>
          }
        >
          {novelty.saturationFlag && (
            <p style={{ marginBottom: '0.35rem' }}>
              <i className="ti ti-alert-circle" aria-hidden="true" /> Literature saturation detected.
              Consider refining your PICO before building a proposal.
            </p>
          )}
          {novelty.gapStatement && (
            <div className="input-block" style={{ marginTop: '0.35rem' }}>
              <div className="input-block-label">
                <i className="ti ti-book" aria-hidden="true" />
                Gap Statement
              </div>
              <div>{novelty.gapStatement}</div>
            </div>
          )}
          {novelty.keywordAnalysis && (
            <div className="input-block" style={{ marginTop: '0.35rem' }}>
              <div className="input-block-label">
                <i className="ti ti-tags" aria-hidden="true" />
                Keyword Analysis
                {novelty.keywordAnalysis.clinicalKeywordsMissing &&
                  Object.keys(novelty.keywordAnalysis.clinicalKeywordsMissing).length > 0 && (
                    <StatusBadge variant="amber" style={{ marginLeft: '6px' }}>
                      {Object.keys(novelty.keywordAnalysis.clinicalKeywordsMissing).length} missing
                    </StatusBadge>
                  )}
              </div>
              {novelty.keywordAnalysis.noveltyIndicators?.length > 0 && (
                <ul style={{ margin: '0.35rem 0 0', paddingLeft: '1.1rem', fontSize: '11px' }}>
                  {novelty.keywordAnalysis.noveltyIndicators.map((item, i) => (
                    <li key={i} style={{ marginBottom: '0.2rem' }}>
                      {item}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
          <RetrievedPaperList papers={novelty.filteredPapers} />
        </ContentCard>
      )}
      {novelty.status === 'error' && (
        <StatusBadge variant="red" icon="ti-x">Novelty check failed</StatusBadge>
      )}
    </div>
  );
}
