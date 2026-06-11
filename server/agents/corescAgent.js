import { callLLM } from './llmClient.js';

const CORESC_SYSTEM_PROMPT = `You are a scientific discourse classifier. Classify each sentence using EXACTLY one of these labels:
Background, Goal, Hypothesis, Method, Conclusion, Motivation, Observation, Other.

Definitions:
- Background: Prior work, established knowledge, citations summarizing what is already known
- Goal: The target or aim of the study being proposed
- Hypothesis: Unconfirmed predictions or expected findings
- Method: Study design, cohort criteria, statistical approaches, index events, time windows
- Conclusion: Inferences, implications, or interpretations drawn from prior evidence
- Motivation: Clinical importance, disease burden, why the problem matters
- Observation: Specific factual observations about the field or data
- Other: Does not fit any above category

Return ONLY valid JSON. No prose. No markdown fences.
Schema: { "classifications": [{ "sentId": number, "coreSCLabel": string }] }`;

const MAX_BATCH_SIZE = 30;

function normalizeHeading(heading) {
  const h = heading.toLowerCase();
  if (h.includes('significance') || h.includes('background')) return 'background';
  if (h.includes('novelty') || h.includes('gap')) return 'novelty';
  if (h.includes('research question') || h.includes('hypothesis') || h.includes('aims')) return 'aims';
  if (h.includes('method') || h.includes('approach') || h.includes('design')) return 'methods';
  if (h.includes('cohort') || h.includes('population')) return 'cohort';
  if (h.includes('outcome')) return 'outcomes';
  if (h.includes('limitation')) return 'limitations';
  if (h.includes('timeline')) return 'timeline';
  if (h.includes('irb') || h.includes('human subject') || h.includes('ethics')) return 'irb';
  if (h.includes('reference') || h.includes('bibliography')) return 'references';
  return 'other';
}

function segmentProposal(proposalText) {
  const blocks = proposalText.split(/(?=^## )/m).filter(Boolean);
  let cursor = 0;
  return blocks.map((block) => {
    const lines = block.split('\n');
    const heading = lines[0].replace(/^## /, '').trim();
    const content = lines.slice(1).join('\n').trim();
    const charStart = proposalText.indexOf(block, cursor);
    const charEnd = charStart + block.length;
    cursor = charEnd;
    return { label: normalizeHeading(heading), heading, content, charStart, charEnd };
  });
}

function splitIntoSentences(section) {
  const headingOffset = section.heading.length + 4;
  const contentBase = section.charStart + headingOffset;
  const raw = section.content.split(/(?<=[.!?])\s+(?=[A-Z])/);
  let contentCursor = 0;

  return raw
    .filter((s) => s.trim().length > 10)
    .map((text) => {
      const trimmed = text.trim();
      const localStart = section.content.indexOf(text, contentCursor);
      const charStart = contentBase + localStart;
      contentCursor = localStart + text.length;
      return {
        sentId: null,
        text: trimmed,
        section: section.label,
        charStart,
        charEnd: charStart + trimmed.length,
        coreSCLabel: null
      };
    });
}

function fallbackClassify(sentence, sectionLabel) {
  const t = sentence.toLowerCase();
  if (sectionLabel === 'background' || sectionLabel === 'novelty') {
    if (/studies (have|showed|found|demonstrated)|prior work|previously|et al|published/.test(t)) {
      return 'Background';
    }
    if (/gap|missing|unknown|no study|limited evidence|understudied/.test(t)) {
      return 'Motivation';
    }
  }
  if (sectionLabel === 'aims') {
    if (/we (aim|seek|investigate|hypothesize|propose)|our (goal|objective|aim)/.test(t)) {
      return 'Goal';
    }
    if (/we (hypothesize|expect|predict|anticipate)/.test(t)) {
      return 'Hypothesis';
    }
  }
  if (sectionLabel === 'methods' || sectionLabel === 'cohort') return 'Method';
  if (sectionLabel === 'limitations') return 'Observation';
  if (sectionLabel === 'irb') return 'Method';
  if (sectionLabel === 'timeline') return 'Method';
  return 'Other';
}

function chunkArray(items, size) {
  const chunks = [];
  for (let i = 0; i < items.length; i += size) {
    chunks.push(items.slice(i, i + size));
  }
  return chunks;
}

async function classifyBatch(batch) {
  const batchPayload = {
    sentences: batch.map((s) => ({ sentId: s.sentId, text: s.text, section: s.section }))
  };

  let parsed = null;
  try {
    parsed = await callLLM({
      system: CORESC_SYSTEM_PROMPT,
      user: JSON.stringify(batchPayload, null, 2),
      responseFormat: 'json',
      maxTokens: 1500,
      temperature: 0.1,
      model: 'deepseek-v4-flash'
    });
  } catch {
    parsed = null;
  }

  if (!parsed?.classifications?.length) {
    return batch.map((s) => ({
      sentId: s.sentId,
      coreSCLabel: fallbackClassify(s.text, s.section)
    }));
  }

  const labelById = new Map(
    parsed.classifications.map((c) => [c.sentId, c.coreSCLabel])
  );

  return batch.map((s) => ({
    sentId: s.sentId,
    coreSCLabel: labelById.get(s.sentId) || fallbackClassify(s.text, s.section)
  }));
}

export async function classifyCoreSC({ proposalText }) {
  const sections = segmentProposal(proposalText);
  const sentenceBank = [];

  for (const section of sections) {
    const sentences = splitIntoSentences(section);
    sentenceBank.push(...sentences);
  }

  sentenceBank.forEach((s, idx) => {
    s.sentId = idx + 1;
  });

  const batches = chunkArray(sentenceBank, MAX_BATCH_SIZE);
  const classifications = [];

  for (const batch of batches) {
    const batchResults = await classifyBatch(batch);
    classifications.push(...batchResults);
  }

  const labelById = new Map(classifications.map((c) => [c.sentId, c.coreSCLabel]));
  for (const sentence of sentenceBank) {
    sentence.coreSCLabel = labelById.get(sentence.sentId) || fallbackClassify(sentence.text, sentence.section);
  }

  const sectionSummaries = sections.map((s) => ({
    label: s.label,
    heading: s.heading,
    charStart: s.charStart,
    charEnd: s.charEnd,
    sentenceCount: sentenceBank.filter((sent) => sent.charStart >= s.charStart && sent.charEnd <= s.charEnd).length
  }));

  return { sentenceBank, sections: sectionSummaries };
}
