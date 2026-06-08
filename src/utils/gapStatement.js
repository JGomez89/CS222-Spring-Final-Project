export const GAP_PARTS = [
  { key: 'clinicalImportance', label: 'Why the problem matters clinically' },
  { key: 'priorKnowledge', label: 'What is already known' },
  { key: 'remainingGap', label: 'What gap remains' }
];

function normalizeCitations(item, refs = []) {
  if (Array.isArray(item?.citations) && item.citations.length) {
    return item.citations
      .map((c) => ({
        ref: Number(c.ref),
        quote: String(c.quote || '').trim()
      }))
      .filter((c) => c.ref > 0 && c.quote);
  }
  return [];
}

export function normalizeGapSection(value) {
  if (Array.isArray(value)) {
    return value
      .map((item) => {
        if (typeof item === 'string') {
          return { text: item.trim(), refs: [], citations: [] };
        }
        const refs = (Array.isArray(item?.refs) ? item.refs : [])
          .map((ref) => Number(ref))
          .filter((ref) => ref > 0);
        const citations = normalizeCitations(item, refs);
        return {
          text: String(item?.text || '').trim(),
          refs: citations.length ? [...new Set(citations.map((c) => c.ref))] : refs,
          citations
        };
      })
      .filter((item) => item.text);
  }
  if (typeof value === 'string' && value.trim()) {
    return [{ text: value.trim(), refs: [], citations: [] }];
  }
  return [];
}

export function enrichGapWithCitations(gap, priorWork = []) {
  const ranked = [...(priorWork || [])].sort(
    (a, b) => (a.relevanceRank ?? 999) - (b.relevanceRank ?? 999)
  );

  const findPaper = (ref) =>
    ranked.find((p) => p.relevanceRank === ref) || ranked[ref - 1];

  return GAP_PARTS.reduce((acc, { key }) => {
    acc[key] = normalizeGapSection(gap?.[key]).map((bullet) => {
      let citations = bullet.citations;
      if (!citations.length && bullet.refs.length) {
        citations = bullet.refs.map((ref) => {
          const paper = findPaper(ref);
          return {
            ref,
            quote: paper?.summary
              ? `"${paper.summary}"`
              : 'Supporting excerpt unavailable for this reference.'
          };
        });
      }
      return { ...bullet, citations };
    });
    return acc;
  }, createEmptyGap());
}

export function createEmptyGap() {
  return {
    clinicalImportance: [],
    priorKnowledge: [],
    remainingGap: []
  };
}

export function normalizeGapObject(gap = {}) {
  return GAP_PARTS.reduce(
    (acc, { key }) => {
      acc[key] = normalizeGapSection(gap[key]);
      return acc;
    },
    createEmptyGap()
  );
}

export function normalizeGapFromPayload(payload = {}) {
  if (payload.gap && typeof payload.gap === 'object') {
    return normalizeGapObject(payload.gap);
  }
  if (payload.gapStatement) {
    return { ...createEmptyGap(), remainingGap: normalizeGapSection(payload.gapStatement) };
  }
  return createEmptyGap();
}

export function gapFromApiResult(result = {}) {
  const priorWork = result.priorWork || [];
  if (result.gap && typeof result.gap === 'object') {
    return enrichGapWithCitations(normalizeGapObject(result.gap), priorWork);
  }
  if (result.gapStatement) {
    return enrichGapWithCitations(
      { ...createEmptyGap(), remainingGap: normalizeGapSection(result.gapStatement) },
      priorWork
    );
  }
  return null;
}

export function isGapComplete(gap) {
  return GAP_PARTS.every(({ key }) => normalizeGapSection(gap?.[key]).length > 0);
}

export function formatGapStatement(gap) {
  if (!gap) return '';
  return GAP_PARTS.map(({ key, label }) => {
    const bullets = normalizeGapSection(gap[key]);
    if (!bullets.length) return '';
    const lines = bullets.map((bullet) => {
      const refs = bullet.refs?.length ? ` (${bullet.refs.join(', ')})` : '';
      return `• ${bullet.text}${refs}`;
    });
    return `${label}\n${lines.join('\n')}`;
  })
    .filter(Boolean)
    .join('\n\n');
}

export function gapHasContent(gap) {
  return GAP_PARTS.some(({ key }) => normalizeGapSection(gap?.[key]).length > 0);
}

export function getQuotesForRef(gap, ref) {
  const refNum = Number(ref);
  if (!refNum) return [];

  const quotes = [];
  GAP_PARTS.forEach(({ key, label }) => {
    normalizeGapSection(gap?.[key]).forEach((bullet) => {
      (bullet.citations || [])
        .filter((c) => c.ref === refNum)
        .forEach((c) => {
          quotes.push({
            ref: refNum,
            quote: c.quote,
            bulletText: bullet.text,
            section: label
          });
        });
    });
  });
  return quotes;
}
