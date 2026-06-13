import { useEffect, useRef } from 'react';

/**
 * Live activity feed shown while novelty research / synthesis runs.
 * entries: { message, source: 'pubmed' | 'novelty', at? }[]
 */
export default function NoveltyActivityLog({ entries = [] }) {
  const scrollRef = useRef(null);

  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [entries.length]);

  if (!entries.length) return null;

  return (
    <div className="novelty-activity-log" role="log" aria-live="polite" aria-relevant="additions">
      <div className="novelty-activity-log-header">
        <i className="ti ti-terminal-2" aria-hidden="true" />
        Pipeline activity
      </div>
      <div className="novelty-activity-log-body" ref={scrollRef}>
        {entries.map((entry, i) => (
          <div
            key={`${entry.at || i}-${entry.message}`}
            className={`novelty-activity-line novelty-activity-line--${entry.source || 'novelty'}`}
          >
            <span className="novelty-activity-source">
              {entry.source === 'pubmed' ? 'PubMed' : 'Novelty'}
            </span>
            <span className="novelty-activity-message">{entry.message}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
