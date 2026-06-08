import { callLLM } from './llmClient.js';
import { isComparatorApplicable } from '../panel/picoNormalize.js';

const SYSTEM = `Generate a project summary for a TriNetX research proposal.
Return JSON: {
  "workingTitle": "short title ~10 words",
  "segments": [
    { "text": "prose fragment", "source": "population|intervention|comparator|outcome|studyType|connector", "status": "ok|warn|missing" }
  ]
}
Never generate prose for missing fields — use status "missing" and text like "[MISSING: comparator]".
For flagged fields use status "warn" and show the issue in the text.`;

const SOURCE_TO_FIELD = {
  population: 'population',
  intervention: 'intervention',
  comparator: 'comparator',
  outcome: 'outcome'
};

function buildLocalSummary(pico, coherencyCriteria = [], comparatorApplicable = true) {
  const fieldStatus = (field) => {
    const crit = coherencyCriteria.find((c) => c.id.includes(field.toUpperCase().slice(0, 3)));
    if (!pico[field] && field !== 'studyType') return 'missing';
    if (crit?.status === 'warn' || crit?.status === 'fail') return 'warn';
    return 'ok';
  };

  const seg = (text, source, status) => ({ text, source, status });

  const segments = [];
  if (pico.population) segments.push(seg(`Among ${pico.population}`, 'population', fieldStatus('population')));
  else segments.push(seg('[MISSING: population]', 'population', 'missing'));

  segments.push(seg(', we will examine whether initiation of ', 'connector', 'ok'));
  if (pico.intervention) segments.push(seg(pico.intervention, 'intervention', fieldStatus('intervention')));
  else segments.push(seg('[MISSING: intervention]', 'intervention', 'missing'));

  if (comparatorApplicable) {
    segments.push(seg(' compared to ', 'connector', 'ok'));
    const compCrit = coherencyCriteria.find((c) => c.id.includes('COMPARATOR'));
    if (pico.comparator) {
      const warn = compCrit?.status === 'warn' || compCrit?.status === 'fail';
      segments.push(seg(
        warn ? `[⚠ ${pico.comparator} — ${compCrit?.issue || 'needs review'}]` : pico.comparator,
        'comparator',
        warn ? 'warn' : 'ok'
      ));
    } else segments.push(seg('[MISSING: comparator]', 'comparator', 'missing'));
  }

  segments.push(seg(comparatorApplicable ? ' affects ' : ' affects ', 'connector', 'ok'));
  if (pico.outcome) segments.push(seg(pico.outcome, 'outcome', fieldStatus('outcome')));
  else segments.push(seg('[MISSING: outcome]', 'outcome', 'missing'));

  if (pico.followUpDuration) {
    segments.push(seg(` over ${pico.followUpDuration}`, 'connector', 'ok'));
  }
  segments.push(seg(` using a ${pico.studyType || 'observational'} design.`, 'studyType', 'ok'));

  const title = [pico.intervention, pico.outcome, pico.population].filter(Boolean).slice(0, 3).join(' vs ') || 'Untitled Study';
  return { workingTitle: title.slice(0, 80), segments };
}

function mergeSpecificityLevels(segments, specificityDimensions = []) {
  const byField = Object.fromEntries(
    (specificityDimensions || []).map((d) => [d.field, d])
  );

  return segments.flatMap((seg) => {
    const field = SOURCE_TO_FIELD[seg.source];
    if (!field) return [seg];
    const dim = byField[field];
    if (field === 'comparator' && dim && dim.applicable === false) {
      return [];
    }
    if (seg.status === 'warn' || seg.status === 'missing') {
      return [{ ...seg, specificityLevel: undefined }];
    }
    return [{
      ...seg,
      specificityLevel: dim?.level || undefined
    }];
  });
}

export async function generatePanelSummary({ pico, coherencyCriteria = [], specificityDimensions = [] }) {
  const comparatorApplicable = isComparatorApplicable(pico?.studyType, pico?.comparator);

  let parsed = null;
  try {
    parsed = await callLLM({
      system: SYSTEM,
      user: JSON.stringify({ pico, coherencyCriteria }),
      responseFormat: 'json'
    });
  } catch {
    parsed = null;
  }

  const content = parsed?.segments?.length
    ? parsed
    : buildLocalSummary(pico, coherencyCriteria, comparatorApplicable);

  const segments = mergeSpecificityLevels(content.segments, specificityDimensions);
  const snapshot = { ...pico };

  return {
    summary: {
      workingTitle: content.workingTitle || 'Untitled Study',
      description: { segments },
      generatedFromSnapshot: snapshot,
      generatedAt: Date.now(),
      isStale: false
    }
  };
}
