import { callLLM } from './llmClient.js';
import { formatGapForPrompt } from '../utils/gapFormat.js';

const PICO_FIELDS = ['population', 'exposure', 'comparator', 'outcome'];

const COMPOUND_PATTERNS = [
  /\band\b.*\b(and|also|additionally)\b/i,
  /\b(first|second|third)\b.*\b(aim|objective|question)\b/i,
  /\b\d+\.\s/,
  /;\s*however/i
];

const REVIEW_SYSTEM_PROMPT = `You are a TriNetX research design reviewer (PICO Reviewer).
Review each PICo field against the student's research gap and focus rules.
Return strict JSON:
{
  "compoundAim": false,
  "summary": "One sentence overall assessment",
  "fields": {
    "population": { "status": "ok|warn|block", "comment": "", "recommendsPivot": false, "suggestion": "" },
    "exposure": { "status": "ok|warn|block", "comment": "", "recommendsPivot": false, "suggestion": "" },
    "comparator": { "status": "ok|warn|block", "comment": "", "recommendsPivot": false, "suggestion": "" },
    "outcome": { "status": "ok|warn|block", "comment": "", "recommendsPivot": false, "suggestion": "" }
  }
}

Rules:
- Every field must include a non-empty comment explaining how that field aligns or misaligns with remainingGap.
- compoundAim true when the overall question packs multiple aims, endpoints, or populations. Flag affected fields as "block".
- Gap misalignment: a field contradicts remainingGap or is too vague to test the gap → "warn" with recommendsPivot true and a comment that explicitly recommends pivoting that component.
- Severe gap contradiction → "block" with recommendsPivot true when pivoting that field would help address the gap.
- When recommendsPivot is true, the comment must explicitly recommend pivoting that PICO component.
- Aligned fields: status "ok", recommendsPivot false, comment affirms gap alignment.
- Empty optional I/C fields for descriptive studies should be "ok" with an explanatory comment, not blocked.
- suggestion must be a ready-to-use replacement phrase when status is "block" or "warn"; empty when status is "ok".`;

function hasCompoundQuestion(text) {
  const value = String(text || '').trim();
  if (!value) return false;
  return COMPOUND_PATTERNS.some((pattern) => pattern.test(value));
}

function emptyFieldReview() {
  return { status: 'ok', comment: '', recommendsPivot: false, suggestion: '' };
}

export function createEmptyPicoReview() {
  return {
    compoundAim: false,
    summary: '',
    reviewedAt: null,
    fields: PICO_FIELDS.reduce((acc, key) => {
      acc[key] = emptyFieldReview();
      return acc;
    }, {})
  };
}

function normalizeFieldReview(raw) {
  const status = ['ok', 'warn', 'block'].includes(raw?.status) ? raw.status : 'ok';
  const comment = String(raw?.comment || raw?.issue || '').trim();
  return {
    status,
    comment,
    recommendsPivot: Boolean(raw?.recommendsPivot),
    suggestion: String(raw?.suggestion || '').trim()
  };
}

function normalizeReview(parsed) {
  const base = createEmptyPicoReview();
  if (!parsed || typeof parsed !== 'object') return base;

  base.compoundAim = Boolean(parsed.compoundAim);
  base.summary = String(parsed.summary || '').trim();
  base.reviewedAt = new Date().toISOString();
  PICO_FIELDS.forEach((key) => {
    base.fields[key] = normalizeFieldReview(parsed.fields?.[key]);
  });
  return base;
}

function localFallbackReview({ pico, gap, rawIdea }) {
  const review = createEmptyPicoReview();
  const combined = [rawIdea, ...PICO_FIELDS.map((k) => pico?.[k])].filter(Boolean).join(' ');

  if (hasCompoundQuestion(combined)) {
    review.compoundAim = true;
    review.summary = 'Compound aim detected — narrow to a single focused research question.';
    const outcomeText = String(pico?.outcome || '');
    if (hasCompoundQuestion(outcomeText) || hasCompoundQuestion(rawIdea)) {
      review.fields.outcome = {
        status: 'block',
        comment:
          'Outcome bundles multiple endpoints or aims. Pivot or narrow to one primary hard EHR-coded outcome aligned with a single aim.',
        recommendsPivot: true,
        suggestion: 'State one primary hard EHR-coded outcome aligned with a single aim.'
      };
    } else {
      review.fields.population = {
        status: 'block',
        comment:
          'Research question appears to combine multiple aims. Consider pivoting population to narrow scope.',
        recommendsPivot: true,
        suggestion: 'Narrow population and scope to one answerable question.'
      };
    }
    PICO_FIELDS.forEach((key) => {
      if (!review.fields[key].comment) {
        review.fields[key] = {
          status: 'ok',
          comment: 'No compound-aim concern for this field (local review).',
          recommendsPivot: false,
          suggestion: ''
        };
      }
    });
    review.reviewedAt = new Date().toISOString();
    return review;
  }

  const remaining = (gap?.remainingGap || []).map((b) => String(b.text || b).toLowerCase()).join(' ');
  if (remaining && !String(pico?.outcome || '').trim()) {
    review.fields.outcome = {
      status: 'warn',
      comment:
        'Outcome is empty but the gap implies a measurable endpoint. Consider pivoting outcome to address the remaining gap.',
      recommendsPivot: true,
      suggestion: 'Define one primary outcome that directly addresses the remaining gap.'
    };
    review.summary = 'Outcome may not yet support the stated research gap.';
  }

  PICO_FIELDS.forEach((key) => {
    if (!review.fields[key].comment) {
      review.fields[key] = emptyFieldReview();
    }
  });

  review.reviewedAt = new Date().toISOString();
  return review;
}

export async function reviewPico({ pico, gap, studyType, rawIdea, priorWork }) {
  const gapText = formatGapForPrompt(gap);
  const picoText = PICO_FIELDS.map((key) => `${key}: ${pico?.[key] || '(empty)'}`).join('\n');

  let parsed = null;
  try {
    parsed = await callLLM({
      system: REVIEW_SYSTEM_PROMPT,
      user: [
        `Study type: ${studyType || 'not specified'}`,
        `Research idea: ${rawIdea || '(none)'}`,
        `PICo:\n${picoText}`,
        `Research gap:\n${gapText}`,
        priorWork?.length ? `Prior work count: ${priorWork.length}` : ''
      ].join('\n\n'),
      responseFormat: 'json'
    });
  } catch {
    parsed = null;
  }

  if (parsed?.fields) {
    return normalizeReview(parsed);
  }

  return localFallbackReview({ pico, gap, rawIdea });
}
