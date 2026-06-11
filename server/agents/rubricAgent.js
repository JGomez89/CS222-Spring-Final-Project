import { classifyCoreSC } from './corescAgent.js';
import {
  getCriteriaForStudyType,
  UNIVERSAL_CRITERIA,
  TTE_CRITERIA,
  UNIVERSAL_PASS_THRESHOLD,
  TTE_PASS_THRESHOLD,
  METHODS_WORD_FRACTION_FAIL,
  MIN_WORD_COUNT,
  MAX_WORD_COUNT
} from './rubricCriteria.js';
import { callLLM } from './llmClient.js';

const RUBRIC_BATCH_SYSTEM_PROMPT = `You are a clinical research proposal judge evaluating against a LOCKED BINARY RUBRIC.
Return ONLY valid JSON. No prose. No markdown fences.

Rules:
1. Score EACH criterion independently. Do not let one criterion's evidence influence another.
2. Decision = "pass" requires EXPLICIT positive evidence from the provided sentences.
3. For each criterion, extract VERBATIM quotes from the provided sentence bank only.
   - Quote text must be an exact substring of the provided sentences.
   - Cite the sentId of the source sentence.
4. Boundary justification: explain why not the opposite verdict.
5. Anti-halo: do NOT output identical verdicts across all criteria unless strictly warranted.
6. If autoFail is true and criterion fails, set status to "auto-fail".

Return schema:
{
  "results": [
    {
      "id": string,
      "status": "pass" | "fail" | "auto-fail",
      "score": 1 | 0,
      "evidence": {
        "quotes": [
          { "text": string, "sentId": number, "charStart": number, "charEnd": number, "interpretation": string }
        ],
        "boundaryJustification": string
      },
      "revisionInstruction": string | null
    }
  ]
}`;

const BATCH_CATEGORIES = ['A', 'B', 'C', 'D', 'TTE'];

function computeWordCount(proposalText, sections) {
  const referenceSection = sections.find((s) => s.label === 'references');
  const refStart = referenceSection?.charStart ?? proposalText.length;
  const bodyText = proposalText.slice(0, refStart);
  const total = bodyText.split(/\s+/).filter(Boolean).length;
  const methodsSection = sections.find((s) => s.label === 'methods');
  const methodsText = methodsSection
    ? proposalText.slice(methodsSection.charStart, methodsSection.charEnd)
    : '';
  const methods = methodsText.split(/\s+/).filter(Boolean).length;
  return { total, methods, methodsFraction: total > 0 ? methods / total : 0 };
}

function gradeDeterministic(criterion, wordCount) {
  if (criterion.id === 'E1') {
    const pass = wordCount.total >= MIN_WORD_COUNT && wordCount.total <= MAX_WORD_COUNT;
    return {
      id: criterion.id,
      status: pass ? 'pass' : 'fail',
      score: pass ? 1 : 0,
      evidence: { quotes: [], boundaryJustification: `Word count: ${wordCount.total}` },
      revisionInstruction: pass
        ? null
        : wordCount.total < MIN_WORD_COUNT
          ? 'Proposal is too short. Expand background and methods sections.'
          : 'Proposal exceeds 4 pages of non-reference content. Condense.'
    };
  }
  if (criterion.id === 'E2') {
    const pass = wordCount.methodsFraction <= METHODS_WORD_FRACTION_FAIL;
    return {
      id: criterion.id,
      status: pass ? 'pass' : 'fail',
      score: pass ? 1 : 0,
      evidence: {
        quotes: [],
        boundaryJustification: `Methods: ${Math.round(wordCount.methodsFraction * 100)}% of total word count`
      },
      revisionInstruction: pass
        ? null
        : 'Methods section exceeds 60% of total word count. Expand background and significance.'
    };
  }
  return null;
}

function keywordFallback(criterion, proposalText) {
  const t = proposalText.toLowerCase();
  const verdictMap = {
    D1: /irb|institutional review|exempt|30442|dnhsr/.test(t),
    TTE2: !/non.?user|untreated|no treatment|general population/.test(t),
    TTE4: /index date|time.zero|first prescription|date of/.test(t),
    C1: /retrospective cohort|target trial emulation|cross-sectional|case.control/.test(t),
    C5: /month|week|timeline|by [a-z]+ 20\d\d|12-month|6-month/.test(t)
  };
  const pass = verdictMap[criterion.id] ?? false;
  return {
    id: criterion.id,
    status: criterion.autoFail && !pass ? 'auto-fail' : pass ? 'pass' : 'fail',
    score: pass ? 1 : 0,
    evidence: { quotes: [], boundaryJustification: 'LLM unavailable — keyword fallback used.' },
    revisionInstruction: pass ? null : `See criterion ${criterion.id}: ${criterion.failCondition}`
  };
}

function filterSentencesForBatch(sentenceBank, batch) {
  const labels = new Set(batch.flatMap((c) => c.coreSCLabels));
  if (labels.size === 0) return sentenceBank;
  return sentenceBank.filter((s) => labels.has(s.coreSCLabel));
}

function normalizeResult(result, criterion) {
  const status = result.status || (result.score === 1 ? 'pass' : criterion.autoFail ? 'auto-fail' : 'fail');
  return {
    id: criterion.id,
    status,
    score: status === 'pass' ? 1 : 0,
    evidence: result.evidence || { quotes: [], boundaryJustification: '' },
    revisionInstruction: result.revisionInstruction ?? null
  };
}

async function gradeBatch(batch, sentenceBank, proposalText, pico, studyType) {
  const filteredBank = filterSentencesForBatch(sentenceBank, batch);
  const batchPayload = {
    criteria: batch.map((c) => ({
      id: c.id,
      name: c.name,
      passCondition: c.passCondition,
      failCondition: c.failCondition,
      autoFail: c.autoFail,
      minEvidence: c.minEvidence
    })),
    relevantSentences: filteredBank,
    pico,
    studyType
  };

  let parsed = null;
  try {
    parsed = await callLLM({
      system: RUBRIC_BATCH_SYSTEM_PROMPT,
      user: JSON.stringify(batchPayload, null, 2),
      responseFormat: 'json',
      maxTokens: 3000,
      temperature: 0.1,
      model: 'deepseek-v4-pro'
    });
  } catch {
    parsed = null;
  }

  if (!parsed?.results?.length) {
    return batch.map((c) => keywordFallback(c, proposalText));
  }

  const resultById = new Map(parsed.results.map((r) => [r.id, r]));
  return batch.map((c) => {
    const raw = resultById.get(c.id);
    if (!raw) return keywordFallback(c, proposalText);
    return normalizeResult(raw, c);
  });
}

function aggregateResults(criteriaResults, studyType) {
  const universal = criteriaResults.filter((r) => UNIVERSAL_CRITERIA.find((c) => c.id === r.id));
  const tte = studyType === 'tte'
    ? criteriaResults.filter((r) => TTE_CRITERIA.find((c) => c.id === r.id))
    : null;

  const autoFails = criteriaResults
    .filter((r) => r.status === 'auto-fail')
    .map((r) => r.id);

  const universalPassCount = universal.filter((r) => r.status === 'pass').length;
  const ttePassCount = tte ? tte.filter((r) => r.status === 'pass').length : null;

  const universalPasses = universalPassCount >= UNIVERSAL_PASS_THRESHOLD;
  const ttePasses = tte ? ttePassCount >= TTE_PASS_THRESHOLD : true;
  const noAutoFails = autoFails.length === 0;

  const overallStatus = autoFails.length > 0
    ? 'hard-fail'
    : !universalPasses || !ttePasses
      ? 'fail'
      : 'pass';

  return {
    universalCore: {
      passCount: universalPassCount,
      totalCount: 16,
      status: universalPasses && noAutoFails ? 'pass' : 'fail'
    },
    tteModule: tte
      ? {
          passCount: ttePassCount,
          totalCount: 10,
          status: ttePasses && noAutoFails ? 'pass' : 'fail'
        }
      : null,
    criteria: criteriaResults,
    autoFails,
    overallStatus,
    advancement: overallStatus === 'pass'
  };
}

export async function gradeProposal({ proposalText, studyType, pico }) {
  const { sentenceBank, sections } = await classifyCoreSC({ proposalText });
  const wordCount = computeWordCount(proposalText, sections);
  const criteria = getCriteriaForStudyType(studyType);

  const deterministicResults = criteria
    .filter((c) => c.deterministic)
    .map((c) => gradeDeterministic(c, wordCount));

  const llmCriteria = criteria.filter((c) => !c.deterministic);
  const batches = BATCH_CATEGORIES.map((category) => {
    if (category === 'TTE' && studyType !== 'tte') return [];
    return llmCriteria.filter((c) => c.category === category);
  }).filter((batch) => batch.length > 0);

  const llmResults = [];
  for (const batch of batches) {
    const batchResults = await gradeBatch(batch, sentenceBank, proposalText, pico || {}, studyType);
    llmResults.push(...batchResults);
  }

  const criteriaResults = [...deterministicResults, ...llmResults];
  const gradeResult = aggregateResults(criteriaResults, studyType);

  return { gradeResult, sentenceBank, wordCount };
}
