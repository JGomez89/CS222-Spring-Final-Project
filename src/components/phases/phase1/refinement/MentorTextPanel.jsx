import { useMemo } from 'react';

const CITE_PATTERN = /\[([^\]]+)\]/g;

function buildPaperIndex(options = []) {
  const index = new Map();
  for (const opt of options) {
    for (const paper of opt.citedPapers || []) {
      const key = `${paper.authors} ${paper.year}`.trim().toLowerCase();
      const altKey = `[${paper.authors} ${paper.year}]`.toLowerCase();
      index.set(key, paper);
      index.set(altKey.replace(/[\[\]]/g, ''), paper);
      index.set(`${paper.authors?.split(',')[0]?.trim()} ${paper.year}`.toLowerCase(), paper);
    }
  }
  return index;
}

export function MentorTextPanel({ mentorText, options = [], onCitationClick }) {
  const paperIndex = useMemo(() => buildPaperIndex(options), [options]);

  const parts = useMemo(() => {
    const text = mentorText || '';
    const segments = [];
    let last = 0;
    let match;
    const re = new RegExp(CITE_PATTERN);
    while ((match = re.exec(text)) !== null) {
      if (match.index > last) {
        segments.push({ type: 'text', value: text.slice(last, match.index) });
      }
      segments.push({ type: 'cite', value: match[1], raw: match[0] });
      last = match.index + match[0].length;
    }
    if (last < text.length) segments.push({ type: 'text', value: text.slice(last) });
    return segments.length ? segments : [{ type: 'text', value: text }];
  }, [mentorText]);

  function resolvePaper(citeLabel) {
    const key = citeLabel.trim().toLowerCase();
    return paperIndex.get(key) || null;
  }

  return (
    <div
      className="rounded border px-4 py-3"
      style={{ borderColor: 'var(--tnx-border)', background: 'var(--tnx-neutral-bg)' }}
    >
      <p className="mb-2 text-[10px] font-medium uppercase tracking-wide" style={{ color: 'var(--tnx-teal)' }}>
        Mentor guidance
      </p>
      <div className="text-[11px] leading-relaxed whitespace-pre-wrap" style={{ color: 'var(--tnx-text-primary)' }}>
        {parts.map((part, idx) => {
          if (part.type === 'text') return <span key={idx}>{part.value}</span>;
          const paper = resolvePaper(part.value);
          if (!paper) return <span key={idx}>{part.raw}</span>;
          return (
            <button
              key={idx}
              type="button"
              onClick={() => onCitationClick(paper)}
              className="mx-0.5 rounded px-1 py-0.5 text-[10px] font-medium underline-offset-2 hover:underline"
              style={{ background: 'var(--tnx-teal-light)', color: 'var(--tnx-teal)' }}
            >
              {part.raw}
            </button>
          );
        })}
      </div>
    </div>
  );
}
