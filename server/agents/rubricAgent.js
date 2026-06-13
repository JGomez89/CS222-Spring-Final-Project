import { classifyCoreSC } from './corescAgent.js';
import {
  getCriteriaForStudyType,
  getSeverityDistribution,
  UNIVERSAL_CRITERIA,
  TTE_CRITERIA,
  UNIVERSAL_PASS_THRESHOLD,
  TTE_PASS_THRESHOLD,
  METHODS_WORD_FRACTION_FAIL,
  MIN_WORD_COUNT,
  MAX_WORD_COUNT
} from './rubricCriteria.js';
import { callLLM } from './llmClient.js';

// ============================================================================
// IMPROVED BATCH SYSTEM PROMPT
// Evidence-anchored, anti-halo enforced, severity-aware
// ============================================================================

const RUBRIC_BATCH_SYSTEM_PROMPT_V2 = `You are a clinical research proposal judge evaluating against a LOCKED BINARY RUBRIC.
Return ONLY valid JSON. No prose. No markdown fences.

CORE RULES:
1. Score EACH criterion independently. Do not let one criterion's evidence influence another (anti-halo).
2. PASS requires AFFIRMATIVE PROOF: explicit, positive evidence in the provided sentences.
3. FAIL is absence of evidence or contradictory evidence.
4. For pass verdict: extract verbatim quotes from provided sentences. Quote must be exact substring.
5. For fail verdict: explain what is absent or contradictory.
6. Boundary justification (2–3 sentences): explain why the opposite verdict would not fit.
7. Confidence: 1=minimal evidence (keyword fallback level), 5=definitive (multiple strong quotes, clear intent).
8. Severity: encoding from criterion definition — passed to frontend for prioritization.

ANTI-HALO ENFORCEMENT:
- You will evaluate 26 criteria across categories A, B, C, D, and possibly TTE.
- Expected outcome distribution (for sanity check): NOT all passes, NOT all fails.
- If your verdict set appears suspicious (e.g., all criteria pass, or all fail), revisit verdicts.
- Independent evaluation prevents common errors: allowing a well-written background to inflate methods score, etc.

EVIDENCE STANDARDS:
- Pass: explicit statement, concrete example, or clear commitment (e.g., "we will", "defined as", "meets criteria when")
- Fail: absence of statement, vague language (e.g., "future work", "potentially"), or contradiction
- Quotes must include charStart and charEnd — use running byte offset in proposal text

REVISION INSTRUCTIONS:
For FAIL verdicts, generate a concise, actionable instruction referencing the criterion's revisionKeywords.

KEYWORD COHERENCE (implicit in A4 scoring when keywords are provided):
- Does gap statement mention specific keywords distinguishing this study?
- Are clinical keywords (P, I, C, O) present in background + methods?
- Are methodological keywords coherent with study design stated in C1?
- Flag if major keywords are absent from proposal body (isolated to PICO only).

OUTPUT SIZE:
- Use at most 1 evidence quote per criterion.
- Keep boundaryJustification to 1–2 sentences.
- Keep revisionInstruction to 1 sentence.

Return schema:
{
  "results": [
    {
      "id": string,
      "name": string,
      "status": "pass" | "fail" | "auto-fail",
      "score": 1 | 0,
      "severity": "blocking" | "critical" | "improvable",
      "confidence": 1 | 2 | 3 | 4 | 5,
      "evidence": {
        "quotes": [
          { "text": string, "sentId": number, "charStart": number, "charEnd": number, "interpretation": string }
        ],
        "boundaryJustification": string
      },
      "revisionInstruction": string | null
    }
  ],
  "antiHaloCheck": {
    "passCount": number,
    "failCount": number,
    "autoFailCount": number,
    "expectedRange": { "min": number, "max": number },
    "flagged": boolean
  }
}`;

function getCriteriaCount() {
  return UNIVERSAL_CRITERIA.length + TTE_CRITERIA.length;
}

const BATCH_CATEGORIES = ['A', 'B', 'C', 'D', 'TTE'];
const BATCH_CHUNK_SIZE = 5;
const MAX_SENTENCES_PER_BATCH = 20;
const MAX_SENTENCE_TEXT_CHARS = 400;

// ============================================================================
// WORD COUNT & DETERMINISTIC GRADING
// ============================================================================

function computeWordCount(proposalText, sections) {
  const referenceSection = sections.find((s) => s.label === 'references');
  const refStart = referenceSection?.charStart ?? proposalText.length;
  const bodyText = proposalText.slice(0, refStart);
  const total = bodyText.split(/\s+/).filter(Boolean).length;
  // Aggregate all methods subsections (corescAgent normalizes all Methods — * headings to 'methods')
  const methodsSections = sections.filter((s) => s.label === 'methods');
  const methodsText = methodsSections
    .map((s) => proposalText.slice(s.charStart, s.charEnd))
    .join(' ');
  const methods = methodsText.split(/\s+/).filter(Boolean).length;
  return { total, methods, methodsFraction: total > 0 ? methods / total : 0 };
}

function gradeDeterministic(criterion, wordCount) {
  if (criterion.id === 'E1') {
    const pass = wordCount.total >= MIN_WORD_COUNT && wordCount.total <= MAX_WORD_COUNT;
    return {
      id: criterion.id,
      name: criterion.name,
      status: pass ? 'pass' : 'fail',
      score: pass ? 1 : 0,
      severity: criterion.severity,
      confidence: 5,
      evidence: {
        quotes: [],
        boundaryJustification: `Word count: ${wordCount.total}. ${pass ? 'Within' : 'Outside'} ${MIN_WORD_COUNT}–${MAX_WORD_COUNT} range.`
      },
      revisionInstruction: pass
        ? null
        : wordCount.total < MIN_WORD_COUNT
          ? `Proposal too short (${wordCount.total} words). Expand background and methods to reach ${MIN_WORD_COUNT}–${MAX_WORD_COUNT} words.`
          : `Proposal too long (${wordCount.total} words). Condense to reach ${MIN_WORD_COUNT}–${MAX_WORD_COUNT} words.`
    };
  }
  if (criterion.id === 'E2') {
    const pass = wordCount.methodsFraction <= METHODS_WORD_FRACTION_FAIL;
    const percentage = Math.round(wordCount.methodsFraction * 100);
    return {
      id: criterion.id,
      name: criterion.name,
      status: pass ? 'pass' : 'fail',
      score: pass ? 1 : 0,
      severity: criterion.severity,
      confidence: 5,
      evidence: {
        quotes: [],
        boundaryJustification: `Methods: ${percentage}% of total. ${pass ? 'Acceptable' : 'Exceeds'} ${Math.round(METHODS_WORD_FRACTION_FAIL * 100)}% threshold.`
      },
      revisionInstruction: pass
        ? null
        : `Methods section is ${percentage}% of proposal. Reduce to ≤${Math.round(METHODS_WORD_FRACTION_FAIL * 100)}% by expanding background, significance, or study rationale.`
    };
  }
  return null;
}

// ============================================================================
// IMPROVED KEYWORD FALLBACK — FIX 1: TTE2 now uses explicit positive/negative logic
// Stronger patterns + severity awareness + confidence scoring
// ============================================================================

function keywordFallback(criterion, proposalText) {
  const t = proposalText.toLowerCase();

  // Criterion-specific patterns: positive (must match) and/or negative (must NOT match)
  // Pattern can be: RegExp (simple positive match) or { positive?: RegExp, negative?: RegExp }
  const patterns = {
    D1: /\birb\b|\binstitutional\s+review\b|\bexempt\b|\b30442\b|\bdnhsr\b/,
    D2: /\blimit|bias|confound|capture|generalizab|missing\s+data/,
    C1: /\bretro|cohort\b|cross.?section|case.?control|target\s+trial\b|tte\b/,
    C5: /\bmonth|week|timeline|phase|by\s+(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec|20\d\d)/,
    TTE1: /\btarget\s+trial\b|\bemulat|hypothetical\b/,
    // FIX: TTE2 must have active comparator AND NOT have non-user/untreated language
    TTE2: {
      positive: /\bactive\s+.*\bcomparator|drug.*vs.*drug|treatment.*vs.*treatment/,
      negative: /\bnon.?user|\buntreated|\bno\s+treatment|\bgeneral\s+population|\busual\s+care/
    },
    TTE3: /\bnew.?user|incident|washout|lookback|clean\s+period|6.?month|12.?month/,
    TTE4: /\bindex\s+date|time.?zero|first\s+prescription|date\s+of\s+(?:treatment|initiation)/,
    TTE5: /\bwashout|lookback.*\b(?:month|year)|clean.*(?:month|year)/,
    A4: /\bprior\s+study|no.*study.*compar|specific.*gap|P\s*\+\s*I\s*\+\s*C\s*\+\s*O/
  };

  const testPattern = (patternSpec) => {
    if (patternSpec instanceof RegExp) {
      // Simple positive match
      return patternSpec.test(t);
    }
    if (typeof patternSpec === 'object' && patternSpec !== null) {
      // Explicit positive/negative logic
      const positivePass = !patternSpec.positive || patternSpec.positive.test(t);
      const negativePass = !patternSpec.negative || !patternSpec.negative.test(t);
      return positivePass && negativePass;
    }
    return false;
  };

  const pattern = patterns[criterion.id];
  const pass = pattern ? testPattern(pattern) : false;

  return {
    id: criterion.id,
    name: criterion.name,
    status: criterion.autoFail && !pass ? 'auto-fail' : pass ? 'pass' : 'fail',
    score: pass ? 1 : 0,
    severity: criterion.severity,
    confidence: 1, // Low confidence — fallback only
    evidence: {
      quotes: [],
      boundaryJustification:
        'LLM call failed. Verdict based on keyword heuristic only (low confidence). Please re-grade when LLM available.'
    },
    revisionInstruction: pass ? null : buildFallbackRevision(criterion)
  };
}

function buildFallbackRevision(criterion) {
  const keywords = criterion.revisionKeywords || [];
  if (!keywords.length) {
    return `Review criterion ${criterion.id}: ${criterion.name}. See rubric for pass requirements.`;
  }
  return `Add or clarify: ${keywords.slice(0, 3).join(', ')}. See criterion ${criterion.id}: ${criterion.passCondition}`;
}

// ============================================================================
// SENTENCE FILTERING & BATCH SETUP
// ============================================================================

function filterSentencesForBatch(sentenceBank, batch) {
  const labels = new Set(batch.flatMap((c) => c.coreSCLabels));
  if (labels.size === 0) return sentenceBank;
  return sentenceBank.filter((s) => labels.has(s.coreSCLabel));
}

function slimSentencesForPayload(sentences) {
  return sentences.slice(0, MAX_SENTENCES_PER_BATCH).map((s) => ({
    sentId: s.sentId,
    coreSCLabel: s.coreSCLabel,
    charStart: s.charStart,
    charEnd: s.charEnd,
    text: String(s.text || '').slice(0, MAX_SENTENCE_TEXT_CHARS)
  }));
}

function normalizeResult(result, criterion) {
  const status =
    result.status || (result.score === 1 ? 'pass' : criterion.autoFail ? 'auto-fail' : 'fail');
  return {
    id: criterion.id,
    name: criterion.name,
    status,
    score: status === 'pass' ? 1 : 0,
    severity: result.severity || criterion.severity,
    confidence: result.confidence ?? 3,
    evidence: result.evidence || { quotes: [], boundaryJustification: '' },
    revisionInstruction: result.revisionInstruction ?? null
  };
}

// ============================================================================
// MAIN LLM BATCH GRADING — FIX 2: Collect antiHaloCheck from LLM
// ============================================================================

function buildLlmBatches(llmCriteria, studyType) {
  const batches = [];
  for (const category of BATCH_CATEGORIES) {
    if (category === 'TTE' && studyType !== 'tte') continue;
    const catCriteria = llmCriteria.filter((c) => c.category === category);
    for (let i = 0; i < catCriteria.length; i += BATCH_CHUNK_SIZE) {
      batches.push(catCriteria.slice(i, i + BATCH_CHUNK_SIZE));
    }
  }
  return batches;
}

async function gradeBatchOnce(
  batch,
  sentenceBank,
  proposalText,
  pico,
  studyType,
  domainNarrative,
  keywords
) {
  const filteredBank = slimSentencesForPayload(filterSentencesForBatch(sentenceBank, batch));
  const severity = getSeverityDistribution(studyType);

  const batchPayload = {
    criteriaInBatch: batch.length,
    criteria: batch.map((c) => ({
      id: c.id,
      name: c.name,
      severity: c.severity,
      passCondition: c.passCondition,
      failCondition: c.failCondition,
      passCues: (c.passCues || []).slice(0, 3),
      failCues: (c.failCues || []).slice(0, 3),
      autoFail: c.autoFail,
      minEvidence: c.minEvidence,
      revisionKeywords: (c.revisionKeywords || []).slice(0, 4)
    })),
    relevantSentences: filteredBank,
    pico,
    studyType,
    expectedSeverityDistribution: severity,
    ...(domainNarrative && { domainNarrative }),
    ...(keywords && {
      keywords: {
        clinical: keywords.clinical || [],
        methodological: keywords.methodological || [],
        mechanistic: keywords.mechanistic || [],
        userGenerated: keywords.userGenerated || []
      }
    })
  };

  const payloadStr = JSON.stringify(batchPayload);
  // #region agent log
  if (process.env.DEBUG_AGENT === 'true') {
    fetch('http://127.0.0.1:7755/ingest/0c5d1790-428f-49b1-985a-586adafd85fb',{method:'POST',headers:{'Content-Type':'application/json','X-Debug-Session-Id':'a96557'},body:JSON.stringify({sessionId:'a96557',location:'rubricAgent.js:gradeBatchOnce',message:'Rubric LLM call',data:{criteriaIds:batch.map(c=>c.id),criteriaCount:batch.length,sentenceCount:filteredBank.length,payloadChars:payloadStr.length},timestamp:Date.now(),hypothesisId:'R1-R3',runId:'rubric-fix'})}).catch(()=>{});
  }
  // #endregion

  const parsed = await callLLM({
    system: RUBRIC_BATCH_SYSTEM_PROMPT_V2,
    user: payloadStr,
    responseFormat: 'json',
    maxTokens: 8000,
    temperature: 0.15,
    model: 'deepseek-v4-pro'
  });

  const antiHaloCheckFromBatch = parsed?.antiHaloCheck || null;
  if (!parsed?.results?.length) {
    return null;
  }

  const resultById = new Map(parsed.results.map((r) => [r.id, r]));
  const batchResults = batch.map((c) => {
    const raw = resultById.get(c.id);
    if (!raw) return keywordFallback(c, proposalText);
    return normalizeResult(raw, c);
  });

  // #region agent log
  if (process.env.DEBUG_AGENT === 'true') {
    fetch('http://127.0.0.1:7755/ingest/0c5d1790-428f-49b1-985a-586adafd85fb',{method:'POST',headers:{'Content-Type':'application/json','X-Debug-Session-Id':'a96557'},body:JSON.stringify({sessionId:'a96557',location:'rubricAgent.js:gradeBatchOnce-ok',message:'Rubric batch succeeded',data:{criteriaIds:batch.map(c=>c.id),llmResultCount:parsed.results.length},timestamp:Date.now(),hypothesisId:'R4',runId:'rubric-fix'})}).catch(()=>{});
  }
  // #endregion

  return { results: batchResults, antiHaloCheck: antiHaloCheckFromBatch };
}

async function gradeBatch(
  batch,
  sentenceBank,
  proposalText,
  pico,
  studyType,
  domainNarrative,
  keywords
) {
  try {
    const result = await gradeBatchOnce(
      batch,
      sentenceBank,
      proposalText,
      pico,
      studyType,
      domainNarrative,
      keywords
    );
    if (result) return result;
  } catch (err) {
    console.warn(
      `[rubricAgent] LLM batch failed (${batch.map((c) => c.id).join(',')}):`,
      err.message
    );
    // #region agent log
    if (process.env.DEBUG_AGENT === 'true') {
      fetch('http://127.0.0.1:7755/ingest/0c5d1790-428f-49b1-985a-586adafd85fb',{method:'POST',headers:{'Content-Type':'application/json','X-Debug-Session-Id':'a96557'},body:JSON.stringify({sessionId:'a96557',location:'rubricAgent.js:gradeBatch-err',message:'Rubric batch failed',data:{criteriaIds:batch.map(c=>c.id),err:err.message},timestamp:Date.now(),hypothesisId:'R1-R2',runId:'rubric-fix'})}).catch(()=>{});
    }
    // #endregion
  }

  if (batch.length > 1) {
    const results = [];
    const antiHaloChecks = [];
    for (const criterion of batch) {
      const single = await gradeBatch(
        [criterion],
        sentenceBank,
        proposalText,
        pico,
        studyType,
        domainNarrative,
        keywords
      );
      results.push(...single.results);
      if (single.antiHaloCheck) antiHaloChecks.push(single.antiHaloCheck);
    }
    return { results, antiHaloCheck: antiHaloChecks[0] || null };
  }

  console.error(
    `[rubricAgent] LLM batch failed for ${batch[0]?.id}, falling back to keyword heuristics`
  );
  return {
    results: batch.map((c) => keywordFallback(c, proposalText)),
    antiHaloCheck: null
  };
}

// ============================================================================
// RESULT AGGREGATION WITH SEVERITY TRACKING & ANTI-HALO AUDIT
// FIX 2: Collect antiHaloCheck data from all batches
// ============================================================================

function aggregateResults(criteriaResults, studyType, antiHaloChecks = []) {
  const universal = criteriaResults.filter((r) =>
    UNIVERSAL_CRITERIA.find((c) => c.id === r.id)
  );
  const tte =
    studyType === 'tte'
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

  const overallStatus =
    autoFails.length > 0 ? 'hard-fail' : !universalPasses || !ttePasses ? 'fail' : 'pass';

  // Severity breakdown for frontend prioritization
  const severityBreakdown = {
    blocking: {
      total: criteriaResults.filter((r) => r.severity === 'blocking').length,
      failures: criteriaResults.filter((r) => r.severity === 'blocking' && r.status !== 'pass')
        .length
    },
    critical: {
      total: criteriaResults.filter((r) => r.severity === 'critical').length,
      failures: criteriaResults.filter((r) => r.severity === 'critical' && r.status !== 'pass')
        .length
    },
    improvable: {
      total: criteriaResults.filter((r) => r.severity === 'improvable').length,
      failures: criteriaResults.filter((r) => r.severity === 'improvable' && r.status !== 'pass')
        .length
    }
  };

  // FIX 2: Include antiHaloCheck audit data in result
  const antiHaloAudit = {
    batchChecks: antiHaloChecks.filter(Boolean),
    flaggedCount: antiHaloChecks.filter((c) => c?.flagged).length,
    shouldReview: antiHaloChecks.some((c) => c?.flagged)
  };

  // Log audit warnings if any batches flagged suspicious distributions
  if (antiHaloAudit.shouldReview) {
    console.warn(
      `[rubricAgent] Anti-halo audit: ${antiHaloAudit.flaggedCount}/${antiHaloChecks.length} batches flagged suspicious verdict distribution. Review: ${JSON.stringify(
        antiHaloAudit.batchChecks
      )}`
    );
  }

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
    severityBreakdown,
    antiHaloAudit, // FIX 2: Expose audit for monitoring
    overallStatus,
    advancement: overallStatus === 'pass'
  };
}

// ============================================================================
// PUBLIC GRADING ENDPOINT
// NEW: accepts optional domainNarrative from A2 Historian
// ============================================================================

export async function gradeProposal({
  proposalText,
  studyType,
  pico,
  domainNarrative = null,
  keywords = null
}) {
  const { sentenceBank, sections } = await classifyCoreSC({ proposalText });
  const wordCount = computeWordCount(proposalText, sections);
  const criteria = getCriteriaForStudyType(studyType);

  // Deterministic criteria (E1, E2) — no LLM needed
  const deterministicResults = criteria
    .filter((c) => c.deterministic)
    .map((c) => gradeDeterministic(c, wordCount));

  // LLM criteria — small chunks to avoid output truncation (finish_reason: length)
  const llmCriteria = criteria.filter((c) => !c.deterministic);
  const batches = buildLlmBatches(llmCriteria, studyType);

  const llmResults = [];
  const antiHaloChecks = []; // FIX 2: Collect all batch antiHaloCheck data
  for (const batch of batches) {
    const { results, antiHaloCheck } = await gradeBatch(
      batch,
      sentenceBank,
      proposalText,
      pico || {},
      studyType,
      domainNarrative,
      keywords
    );
    llmResults.push(...results);
    if (antiHaloCheck) {
      antiHaloChecks.push(antiHaloCheck);
    }
  }

  const criteriaResults = [...deterministicResults, ...llmResults];
  // FIX 2: Pass antiHaloChecks to aggregation
  const gradeResult = aggregateResults(criteriaResults, studyType, antiHaloChecks);

  return { gradeResult, sentenceBank, wordCount };
}
