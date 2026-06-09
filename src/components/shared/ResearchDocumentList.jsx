import { ChevronDown, ExternalLink } from 'lucide-react';
import { getQuotesForRef } from '../../utils/gapStatement.js';

function sortByRelevance(documents = []) {
  return [...documents].sort(
    (a, b) =>
      (a.relevanceRank ?? 999) - (b.relevanceRank ?? 999) ||
      (b.relevanceScore ?? 0) - (a.relevanceScore ?? 0) ||
      (b.year || 0) - (a.year || 0)
  );
}

function scoreColor(score) {
  if (score >= 85) return { bg: 'var(--tnx-danger-bg)', text: 'var(--tnx-danger-text)' };
  if (score >= 60) return { bg: 'var(--tnx-warn-bg)', text: 'var(--tnx-warn-text)' };
  return { bg: 'var(--tnx-neutral-bg)', text: 'var(--tnx-text-secondary)' };
}

export function ResearchDocumentList({ documents = [], gap = null }) {
  const ranked = sortByRelevance(documents);

  if (!ranked.length) return null;

  return (
    <div>
      <p className="mb-2 text-[10px] font-medium uppercase tracking-wide" style={{ color: 'var(--tnx-text-muted)' }}>
        References · {ranked.length} document{ranked.length === 1 ? '' : 's'} ranked by relevance
      </p>
      <div className="space-y-1">
        {ranked.map((study, index) => {
          const rank = study.relevanceRank ?? index + 1;
          const score = study.relevanceScore ?? null;
          const scoreStyle = score != null ? scoreColor(score) : null;
          const gapQuotes = getQuotesForRef(gap, rank);

          return (
            <details
              key={`${study.pmid || study.title}-${index}`}
              id={`ref-${rank}`}
              className="group scroll-mt-4 rounded border"
              style={{ borderColor: 'var(--tnx-border)', background: 'var(--tnx-surface)' }}
            >
              <summary
                className="flex cursor-pointer list-none items-start gap-2 px-3 py-2.5 [&::-webkit-details-marker]:hidden"
              >
                <span
                  className="mt-0.5 inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded text-[10px] font-semibold"
                  style={{ background: 'var(--tnx-neutral-bg)', color: 'var(--tnx-text-secondary)' }}
                >
                  {rank}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-[11px] font-medium leading-snug">{study.title}</p>
                  <p className="mt-0.5 text-[10px]" style={{ color: 'var(--tnx-text-muted)' }}>
                    {study.year}
                    {study.closeness ? ` · ${study.closeness}` : ''}
                    {gapQuotes.length ? ` · ${gapQuotes.length} gap excerpt${gapQuotes.length === 1 ? '' : 's'}` : ''}
                  </p>
                </div>
                {score != null && (
                  <span
                    className="shrink-0 rounded px-1.5 py-0.5 text-[9px] font-medium"
                    style={{ background: scoreStyle.bg, color: scoreStyle.text }}
                  >
                    {score}
                  </span>
                )}
                <ChevronDown
                  size={14}
                  className="mt-0.5 shrink-0 transition-transform group-open:rotate-180"
                  style={{ color: 'var(--tnx-text-muted)' }}
                />
              </summary>
              <div
                className="border-t px-3 py-2.5 text-[11px] leading-relaxed"
                style={{ borderColor: 'var(--tnx-border-light)', color: 'var(--tnx-text-secondary)' }}
              >
                <p>{study.summary}</p>
                {study.relevanceRationale && (
                  <p className="mt-2 italic" style={{ color: 'var(--tnx-text-muted)' }}>
                    {study.relevanceRationale}
                  </p>
                )}
                {gapQuotes.length > 0 && (
                  <div className="mt-3">
                    <p className="mb-2 text-[10px] font-medium uppercase tracking-wide" style={{ color: 'var(--tnx-text-muted)' }}>
                      Excerpts cited in research gap
                    </p>
                    <ul className="space-y-2">
                      {gapQuotes.map((item, quoteIndex) => (
                        <li
                          key={`${item.section}-${quoteIndex}`}
                          className="rounded border-l-2 py-1 pl-2.5"
                          style={{ borderColor: 'var(--tnx-blue)' }}
                        >
                          <p className="text-[10px] font-medium" style={{ color: 'var(--tnx-text-muted)' }}>
                            {item.section}
                          </p>
                          <p className="mt-0.5 italic leading-relaxed">
                            &ldquo;{item.quote.replace(/^"|"$/g, '')}&rdquo;
                          </p>
                          <p className="mt-1 text-[10px]" style={{ color: 'var(--tnx-text-muted)' }}>
                            Used for: {item.bulletText}
                          </p>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                {(study.pmid || study.pmcid) && (
                  <div className="mt-3 flex flex-wrap items-center gap-3">
                    {study.pmid && (
                      <a
                        href={`https://pubmed.ncbi.nlm.nih.gov/${study.pmid}/`}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-[10px] font-medium"
                        style={{ color: 'var(--tnx-text-link)' }}
                      >
                        PMID {study.pmid} <ExternalLink size={10} />
                      </a>
                    )}
                    {study.pmcid && (
                      <a
                        href={`https://www.ncbi.nlm.nih.gov/pmc/articles/${study.pmcid}/`}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-[10px] font-medium"
                        style={{ color: 'var(--tnx-text-link)' }}
                      >
                        Full text <ExternalLink size={10} />
                      </a>
                    )}
                  </div>
                )}
              </div>
            </details>
          );
        })}
      </div>
    </div>
  );
}
