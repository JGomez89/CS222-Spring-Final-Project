import { randomUUID } from 'node:crypto';
import { callLLM } from './llmClient.js';
import { buildPubMedQueries, buildBroaderQueries } from './queryBuilder.js';
import { runESearchPipeline, fetchPapersForPmids } from '../services/pubmedService.js';
import { filterAndTierPapers } from './relevanceFilter.js';
import { retrievalCache, buildCacheKey } from '../services/retrievalCache.js';
import { paperCache } from '../services/paperCache.js';
import { createActivityEmitter } from '../utils/activityLog.js';

export class PaperCacheMissError extends Error {
  constructor(missingPmids = []) {
    super(
      `Paper cache miss for ${missingPmids.length} PMID(s). Re-run literature research.`
    );
    this.name = 'PaperCacheMissError';
    this.statusCode = 400;
    this.missingPmids = missingPmids;
  }
}

// ---------------------------------------------------------------------------
// ILC SENTENCE WEIGHTING (§2.2 — ILC Citation Weighting)
// Lightweight keyword heuristic — no LLM call.
// Prioritize: Background, Method
// Deprioritize: Experiment, Hypothesis, Motivation, Observation
// ---------------------------------------------------------------------------

const ILC_WEIGHTS = {
  Background: 1.0,
  Method: 0.9,
  Result: 0.75,
  Conclusion: 0.65,
  Observation: 0.3,
  Motivation: 0.25,
  Hypothesis: 0.2,
  Experiment: 0.15
};

const ILC_PATTERNS = {
  Background: /previous(ly)?|prior (work|studies|research)|has been (shown|established|reported|demonstrated)|et al\.?|published|known that|evidence suggests|literature (shows|indicates|reports)|studies (have|show)|systematic review|meta.?analysis/i,
  Method: /cohort|study design|inclusion|exclusion|propensity|matching|regression|model|analysis|electronic health record|EHR|database|retrospective|prospective|randomized|controlled trial|new.user|washout|index (date|event)|time.zero|PSM|IPTW|federated/i,
  Result: /showed|demonstrated|found (that)?|resulted in|was associated|significantly|p\s*[<>=]|hazard ratio|odds ratio|risk ratio|confidence interval|HR\s*=|OR\s*=|RR\s*=|NNT|absolute risk/i,
  Conclusion: /we conclude|in conclusion|these (findings|results) suggest|overall|taken together|our (study|findings|analysis) (demonstrates?|suggests?|shows?)|implication/i,
  Motivation: /we aimed|the goal|the purpose|important(ly)?|critical|urgent|little is known|limited evidence|understudied|gap in|need to (understand|examine|evaluate)/i,
  Hypothesis: /we hypothesize|we (expect|predict|anticipate)|may (be|reduce|increase|improve)|might|could potentially|it is (possible|likely) that/i,
  Observation: /we (observed|noted|found)|notably|interestingly|in our (cohort|sample|population)|we report|case/i,
  Experiment: /experiment|we (conducted|performed|administered|measured|tested)|in vitro|in vivo|animal model|mouse|rat|cell line/i
};

function tagSentence(sentence) {
  for (const [label, pattern] of Object.entries(ILC_PATTERNS)) {
    if (pattern.test(sentence)) return label;
  }
  return 'Background'; // default — assume background context if unclassifiable
}

/**
 * Always preserve the conclusion sentence(s) from a structured abstract.
 * Returns first 300 chars of background + the conclusion text (up to 400 chars).
 * This ensures the LLM sees "this is the first study" or "no EHR-scale evidence
 * exists" language even when the ILC trimmer would have dropped it under the cap.
 */
function extractNoveltyRelevantText(abstract = '') {
  if (!abstract.trim()) return '';

  const conclusionMatch = abstract.match(
    /(?:conclusion[s]?|finding[s]?|implication[s]?)[:\s]+(.{80,400})/i
  );
  const conclusionText = conclusionMatch ? conclusionMatch[1].trim() : '';
  const backgroundText = abstract.slice(0, 300).trim();

  if (!conclusionText) return backgroundText;
  if (backgroundText === conclusionText) return backgroundText;
  return `${backgroundText} [...] ${conclusionText}`;
}

function weightedAbstractContent(abstract = '', maxChars = 600) {
  if (!abstract.trim()) return '';

  // Split on sentence boundaries
  const sentences = abstract
    .split(/(?<=[.!?])\s+(?=[A-Z])/)
    .map((s) => s.trim())
    .filter((s) => s.length > 20);

  if (!sentences.length) return abstract.slice(0, maxChars);

  // Score each sentence
  const scored = sentences.map((text) => {
    const label = tagSentence(text);
    return { text, label, weight: ILC_WEIGHTS[label] ?? 0.5 };
  });

  // Sort by weight descending, then reconstruct in original order
  const threshold = 0.5; // exclude Experiment, Hypothesis, Motivation, Observation
  const kept = new Set(
    scored
      .filter((s) => s.weight >= threshold)
      .sort((a, b) => b.weight - a.weight)
      .slice(0, 8) // cap at 8 high-value sentences
      .map((s) => s.text)
  );

  // Rebuild in document order, respecting maxChars
  let result = '';
  for (const { text, weight } of scored) {
    if (!kept.has(text)) continue;
    if (result.length + text.length + 1 > maxChars) break;
    result += (result ? ' ' : '') + text;
  }

  return result || abstract.slice(0, maxChars);
}

// ---------------------------------------------------------------------------
// PROMPTS
// ---------------------------------------------------------------------------

// Legacy prompt — kept for LLM-only fallback path
const NOVELTY_SYSTEM_PROMPT = `You are a literature review agent for TriNetX-based clinical research.
Search prior work conceptually and return strict JSON:
{
  "priorWork": [
    {
      "title": "",
      "year": 2023,
      "pmid": "",
      "summary": "",
      "closeness": "Exact|Adjacent|Distant",
      "relevanceRank": 1,
      "relevanceScore": 95,
      "relevanceRationale": ""
    }
  ],
  "gap": {
    "clinicalImportance": [
      {
        "text": "Short atomic clinical importance claim",
        "refs": [1],
        "citations": [{ "ref": 1, "quote": "Verbatim or close excerpt from the paper supporting this claim" }]
      }
    ],
    "priorKnowledge": [{ "text": "", "refs": [1], "citations": [{ "ref": 1, "quote": "" }] }],
    "remainingGap": [{ "text": "", "refs": [2], "citations": [{ "ref": 2, "quote": "" }] }]
  },
  "noveltyFlag": "high|adjacent|novel"
}

Include every substantively relevant TriNetX study, PubMed paper, or landmark trial you can identify for the proposed research idea — do NOT cap the list at 3.
Return as many relevant documents as the topic warrants (often 10–25 for saturated areas; fewer for niche topics). Omit only clearly irrelevant work.
Assign relevanceRank starting at 1 for the closest match; sort priorWork by relevanceRank ascending before returning.
relevanceScore is 0–100 (100 = nearly identical PICO overlap).
relevanceRationale is one sentence explaining overlap with the student's population, exposure, comparator, or outcome.
Populate gap as three sections of many small bullet ideas (not paragraphs). Each bullet is one atomic claim.
Each bullet must include citations: [{ ref, quote }] where quote is the specific excerpt from that paper supporting the bullet.
refs must match citation ref numbers (relevanceRank integers from priorWork).
Use 3–5 small bullets for clinicalImportance, 4–7 for priorKnowledge, 2–4 for remainingGap.
Cite realistic PubMed-style studies when possible. Do not fabricate cohort sizes.`;

// Primary synthesis prompt — extended with ILC-weighted input awareness,
// domain narrative context, and A3 output fields.
const NOVELTY_SYSTEM_PROMPT_V2 = `You are a systematic literature review synthesis agent for a medical research platform.

You will receive:
1. A PICO research question (Population, Intervention/Exposure, Comparator, Outcome)
2. A study type (e.g., target trial emulation, comparative effectiveness)
3. A collection of REAL peer-reviewed papers retrieved from PubMed. Each paper's abstract
   has been pre-filtered to surface Background and Method sentences — these are the most
   informative for establishing what is known and what methodology has been used.
4. (Optional) A domain narrative summarizing the chronological arc of research in this area.

YOUR TASK:
- Rank the provided papers by how closely they match the PICO question
- Build a 3-part gap statement using ONLY the provided papers
- Identify which papers belong in each section of the gap statement
- Generate structured A3 output fields: whatIsKnown, whatIsMissing, gapStatement, saturationFlag

HARD CONSTRAINTS:
1. You MUST NOT invent papers, titles, or PMIDs. Every citation must reference a paper in the
   input retrievedPapers array (matched by pmid).
2. If you cannot find papers supporting a section, say so explicitly:
   "No papers in this retrieval directly address [X]. This represents an evidence gap."
3. Do not summarize papers in the gap statement — extract the specific claim that is relevant.
4. Gap statements must name the specific PICO gap (population + intervention + comparator +
   outcome), not generic statements like "this topic needs more research."
5. whatIsMissing MUST name the specific P+I+C+O triple that has not been studied.

RANKING RULES (closeness score 0–100):
- 95–100: Paper directly compares the exact intervention vs. exact comparator for the exact outcome in the target population using a methodologically similar design
- 85–94: Matches intervention OR comparator + outcome; or same comparison with different outcome
- 75–84: Studies the intervention in target population but different comparator or outcome
- 65–74: Methodologically relevant (same study design or statistical methods) but different drugs or disease
- 50–64: Background relevance (clinical burden, disease epidemiology, drug class effects)
- <50:   Low relevance; should not appear in the output

SECTION ASSIGNMENT:
- "clinicalImportance": Papers establishing disease burden, prevalence, morbidity, clinical need
- "priorKnowledge":     Papers with existing evidence on the comparison, drug class, or related populations
- "remainingGap":       Papers that demonstrate what is known BUT explicitly show what is still missing

SATURATION RULE:
- saturationFlag = true when 3 or more papers have closeness >= 0.85 (near-identical study already published)
- saturationFlag = false otherwise

OUTPUT SIZE:
- Include at most 20 papers in priorWork (highest relevance only).
- Keep gap bullets concise (1 sentence each, max 5 bullets per section).

OUTPUT FORMAT (return valid JSON only, no markdown):
{
  "priorWork": [
    {
      "pmid": "string — must exist in retrievedPapers",
      "title": "string — copy exactly from retrievedPapers",
      "year": number,
      "authors": "string — copy from retrievedPapers",
      "relevanceScore": number (0–100),
      "closeness": number (0.0–1.0),
      "relevanceRationale": "One sentence: why this paper is relevant to the PICO",
      "section": "clinicalImportance | priorKnowledge | remainingGap | background"
    }
  ],
  "gap": {
    "clinicalImportance": [
      { "point": "Claim text ending with citation", "citations": ["pmid1"] }
    ],
    "priorKnowledge": [
      { "point": "Claim text", "citations": ["pmid1", "pmid2"] }
    ],
    "remainingGap": [
      { "point": "Gap text naming specific missing comparison", "citations": ["pmid1"] }
    ]
  },
  "whatIsKnown": "2–3 sentence prose summary of what prior studies have established about this clinical question. Draw from clinicalImportance and priorKnowledge bullets.",
  "whatIsMissing": "1–2 sentence prose statement naming the specific population + intervention + comparator + outcome combination not yet studied at EHR scale.",
  "gapStatement": "Single prose sentence combining whatIsKnown and whatIsMissing: '[what is known]. However, [what is missing].'",
  "saturationFlag": boolean,
  "noveltyFlag": "high | adjacent | novel",
  "noveltyScore": number (0–100, higher = more novel / less studied)
}

noveltyFlag definitions:
- "high": 3 or more papers with closeness >= 0.85 (very similar study already done)
- "adjacent": 1–2 papers with closeness >= 0.85, or 5+ with closeness >= 0.70
- "novel": No papers with closeness >= 0.85 and fewer than 5 with closeness >= 0.70

saturationFlag is true when noveltyFlag is "high".`;

// ---------------------------------------------------------------------------
// UTILITY FUNCTIONS (unchanged)
// ---------------------------------------------------------------------------

const CLOSENESS_SCORE = { Exact: 90, Adjacent: 65, Distant: 35 };

function scoreFromCloseness(closeness) {
  return CLOSENESS_SCORE[closeness] ?? 50;
}

export function rankPriorWork(priorWork = []) {
  return [...priorWork]
    .map((item, index) => ({
      ...item,
      relevanceRank: Number(item.relevanceRank) > 0 ? Number(item.relevanceRank) : index + 1,
      relevanceScore:
        Number(item.relevanceScore) > 0
          ? Number(item.relevanceScore)
          : scoreFromCloseness(item.closeness)
    }))
    .sort(
      (a, b) =>
        a.relevanceRank - b.relevanceRank ||
        b.relevanceScore - a.relevanceScore ||
        (b.year || 0) - (a.year || 0)
    )
    .map((item, index) => ({ ...item, relevanceRank: index + 1 }));
}

function normalizeGapSection(value) {
  if (Array.isArray(value)) {
    return value
      .map((item) => {
        if (typeof item === 'string') return { text: item.trim(), refs: [], citations: [] };
        const citations = (Array.isArray(item?.citations) ? item.citations : [])
          .map((c) => ({ ref: Number(c.ref), quote: String(c.quote || '').trim() }))
          .filter((c) => c.ref > 0 && c.quote);
        const refs = citations.length
          ? [...new Set(citations.map((c) => c.ref))]
          : (Array.isArray(item?.refs) ? item.refs : [])
              .map((ref) => Number(ref))
              .filter((ref) => ref > 0);
        return {
          text: String(item?.text || '').trim(),
          refs,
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

function enrichGapWithCitations(gap, priorWork = []) {
  const findPaper = (ref) =>
    priorWork.find((p) => p.relevanceRank === ref) || priorWork[ref - 1];

  const enrichSection = (items) =>
    normalizeGapSection(items).map((bullet) => {
      let citations = bullet.citations;
      if (!citations.length && bullet.refs.length) {
        citations = bullet.refs.map((ref) => {
          const paper = findPaper(ref);
          return {
            ref,
            quote: paper?.summary || 'Supporting excerpt unavailable for this reference.'
          };
        });
      }
      return { ...bullet, citations };
    });

  return {
    clinicalImportance: enrichSection(gap.clinicalImportance),
    priorKnowledge: enrichSection(gap.priorKnowledge),
    remainingGap: enrichSection(gap.remainingGap)
  };
}

function normalizeGapObject(gap = {}) {
  return {
    clinicalImportance: normalizeGapSection(gap.clinicalImportance),
    priorKnowledge: normalizeGapSection(gap.priorKnowledge),
    remainingGap: normalizeGapSection(gap.remainingGap)
  };
}

function bullet(ref, text, quote) {
  return {
    text,
    refs: [ref],
    citations: [{ ref, quote }]
  };
}

function multiBullet(refs, text, quotesByRef) {
  return {
    text,
    refs,
    citations: refs.map((ref) => ({ ref, quote: quotesByRef[ref] || text }))
  };
}

function normalizeGap(result, pico) {
  const exposure = pico?.exposure || 'the exposure';
  const comparator = pico?.comparator || 'the comparator';

  if (result?.gap && typeof result.gap === 'object') {
    const normalized = normalizeGapObject(result.gap);
    if (!normalized.remainingGap.length && result.gapStatement) {
      normalized.remainingGap = normalizeGapSection(result.gapStatement);
    }
    return normalized;
  }

  if (result?.gapStatement) {
    return {
      clinicalImportance: [],
      priorKnowledge: [],
      remainingGap: normalizeGapSection(result.gapStatement)
    };
  }

  return {
    clinicalImportance: [
      {
        text: 'Cardiovascular disease remains a leading cause of morbidity in adults with type 2 diabetes.',
        refs: []
      }
    ],
    priorKnowledge: [],
    remainingGap: normalizeGapSection(
      `Prior studies leave room to specify ${exposure} versus ${comparator} with clearer new-user design and confounder control in TriNetX.`
    )
  };
}

// ---------------------------------------------------------------------------
// A3 OUTPUT FIELDS — derive saturationFlag, supportingPmids, gapStatement
// when LLM does not return them (fallback path) or for normalization.
// ---------------------------------------------------------------------------

function deriveA3Fields(result, pico) {
  const noveltyFlag = result?.noveltyFlag || 'adjacent';
  const saturationFlag =
    typeof result?.saturationFlag === 'boolean'
      ? result.saturationFlag
      : noveltyFlag === 'high';

  const supportingPmids = (result?.priorWork || [])
    .filter((p) => p.pmid)
    .map((p) => String(p.pmid));

  // Use LLM-generated prose fields if present; derive from bullets otherwise.
  const whatIsKnown =
    String(result?.whatIsKnown || '').trim() ||
    (result?.gap?.priorKnowledge || [])
      .slice(0, 2)
      .map((b) => b.text || b.point || '')
      .filter(Boolean)
      .join(' ');

  const whatIsMissing =
    String(result?.whatIsMissing || '').trim() ||
    (result?.gap?.remainingGap || [])
      .slice(0, 1)
      .map((b) => b.text || b.point || '')
      .filter(Boolean)
      .join(' ') ||
    `No prior study has examined ${pico?.exposure || pico?.intervention || 'the intervention'} versus ${pico?.comparator || 'the comparator'} for ${pico?.outcome || 'the outcome'} in ${pico?.population || 'this population'} at EHR scale.`;

  const gapStatement =
    String(result?.gapStatement || '').trim() ||
    (whatIsKnown && whatIsMissing
      ? `${whatIsKnown} However, ${whatIsMissing}`
      : whatIsMissing);

  return { saturationFlag, supportingPmids, whatIsKnown, whatIsMissing, gapStatement };
}

function normalizeNoveltyResult(result, pico) {
  if (!result?.priorWork?.length) return null;
  const priorWork = rankPriorWork(result.priorWork);
  const gap = enrichGapWithCitations(normalizeGap(result, pico), priorWork);
  const a3 = deriveA3Fields({ ...result, gap }, pico);

  return {
    ...result,
    priorWork,
    gap,
    ...a3
  };
}

// ---------------------------------------------------------------------------
// PAPER PREPARATION — apply ILC weighting before LLM synthesis call
// ---------------------------------------------------------------------------

function closenessToLabel(closeness) {
  if (typeof closeness === 'string') return closeness;
  const n = Number(closeness);
  if (n >= 0.85) return 'Exact';
  if (n >= 0.65) return 'Adjacent';
  return 'Distant';
}

function firstAbstractSentence(abstract = '') {
  const trimmed = abstract.trim();
  const match = trimmed.match(/^(.+?[.!?])(?:\s|$)/);
  const quote = (match ? match[1] : trimmed.slice(0, 200)).trim();
  return quote || 'Supporting excerpt unavailable for this reference.';
}

function preparePapersForLLM(papers) {
  let slice = [...papers].sort((a, b) => b.heuristicScore - a.heuristicScore);
  let abstractLen = 600;

  if (slice.length > 25) slice = slice.slice(0, 25);
  if (slice.length > 20) abstractLen = 250;
  else if (slice.length > 15) abstractLen = 400;

  return {
    papers: slice.map((p) => {
      const raw = p.abstract || '';
      // Layer: ILC-weighted content first, then always append conclusion text (P5)
      const ilcText = weightedAbstractContent(raw, abstractLen);
      const conclusionText = extractNoveltyRelevantText(raw);
      // If the conclusion text adds something the ILC trimmer likely dropped, append it
      const abstract =
        conclusionText && !ilcText.includes(conclusionText.slice(0, 60))
          ? `${ilcText} ${conclusionText}`.trim()
          : ilcText;
      return {
        pmid: p.pmid,
        title: p.title,
        year: p.year,
        authors: p.authors,
        abstract,
        meshTerms: p.meshTerms?.slice(0, 10)
      };
    }),
    papersSentToLLM: slice.length,
    abstractTruncateLen: abstractLen
  };
}

// ---------------------------------------------------------------------------
// GAP CONVERSION AND VALIDATION (unchanged)
// ---------------------------------------------------------------------------

function convertV2GapToLegacy(gapV2, pmidToRank, paperByPmid) {
  const sections = ['clinicalImportance', 'priorKnowledge', 'remainingGap'];
  const result = {};

  for (const section of sections) {
    result[section] = (gapV2?.[section] || [])
      .map((bullet) => {
        const text = String(bullet.point || bullet.text || '').trim();
        if (!text) return null;

        const pmidCitations = (bullet.citations || []).map(String);
        const refs = [...new Set(pmidCitations.map((p) => pmidToRank.get(p)).filter(Boolean))];
        const citations = pmidCitations
          .filter((pmid) => pmidToRank.has(pmid))
          .map((pmid) => {
            const ref = pmidToRank.get(pmid);
            const paper = paperByPmid.get(pmid);
            return {
              ref,
              quote: firstAbstractSentence(paper?.abstract || paper?.summary || '')
            };
          });

        return { text, refs, citations };
      })
      .filter(Boolean);
  }

  return result;
}

function validateAndAdaptOutput(parsed, filteredPapers) {
  const validPMIDs = new Set(filteredPapers.map((p) => p.pmid));
  const paperByPmid = new Map(filteredPapers.map((p) => [p.pmid, p]));

  const priorWork = (parsed.priorWork || [])
    .filter((p) => validPMIDs.has(String(p.pmid)))
    .map((p) => {
      const pmid = String(p.pmid);
      const real = paperByPmid.get(pmid);
      return {
        pmid,
        title: real.title,
        year: real.year,
        authors: real.authors,
        doi: real.doi,
        url: real.url,
        pmcid: real.pmcid,
        journal: real.journal,
        summary: real.abstract?.slice(0, 300) || '',
        closeness: closenessToLabel(p.closeness),
        relevanceScore: Number(p.relevanceScore) > 0 ? Number(p.relevanceScore) : undefined,
        relevanceRationale: p.relevanceRationale || '',
        relevanceDimensions: real.dimensions,
        heuristicScore: real.heuristicScore,
        tier: real.tier
      };
    });

  const ranked = rankPriorWork(priorWork);
  const pmidToRank = new Map(ranked.map((p) => [p.pmid, p.relevanceRank]));
  const gap = convertV2GapToLegacy(parsed.gap, pmidToRank, paperByPmid);

  return {
    priorWork: ranked,
    gap,
    // Pass through new A3 prose fields from LLM if present
    whatIsKnown: parsed.whatIsKnown || '',
    whatIsMissing: parsed.whatIsMissing || '',
    gapStatement: parsed.gapStatement || '',
    saturationFlag: typeof parsed.saturationFlag === 'boolean' ? parsed.saturationFlag : null,
    noveltyFlag: parsed.noveltyFlag || 'adjacent',
    noveltyScore: parsed.noveltyScore
  };
}

// ---------------------------------------------------------------------------
// HARDCODED FALLBACK (unchanged)
// ---------------------------------------------------------------------------

const FALLBACK_PRIOR_WORK = [
  {
    title: 'Real-world effectiveness of semaglutide versus DPP-4 inhibitors on MACE',
    year: 2024,
    pmid: '38123456',
    summary: 'TriNetX target trial emulation comparing GLP-1 RA to DPP-4i in adults with type 2 diabetes.',
    closeness: 'Exact',
    relevanceScore: 96,
    relevanceRationale: 'Matches population, exposure, comparator, and cardiovascular outcome.'
  },
  {
    title: 'Comparative cardiovascular outcomes with GLP-1 receptor agonists in type 2 diabetes',
    year: 2023,
    pmid: '37272534',
    summary: 'Large observational study comparing GLP-1 agonist classes on major adverse cardiovascular events.',
    closeness: 'Exact',
    relevanceScore: 92,
    relevanceRationale: 'Same therapeutic area and hard MACE endpoint in T2D.'
  },
  {
    title: 'Liraglutide versus sitagliptin and cardiovascular events in routine care',
    year: 2022,
    pmid: '35678901',
    summary: 'Active-comparator new-user design using federated EHR data.',
    closeness: 'Exact',
    relevanceScore: 88,
    relevanceRationale: 'Direct active-comparator antidiabetic comparison with MACE.'
  },
  {
    title: 'TriNetX-based target trial emulation of antidiabetic therapies',
    year: 2022,
    pmid: '35112233',
    summary: 'Methods paper describing TTE workflow, washout, and PSM in federated networks.',
    closeness: 'Adjacent',
    relevanceScore: 72,
    relevanceRationale: 'Methods precedent for the proposed study design rather than identical PICO.'
  },
  {
    title: 'SGLT2 inhibitors and GLP-1 RAs: comparative effectiveness in cardiometabolic disease',
    year: 2023,
    pmid: '36890123',
    summary: 'Network meta-analysis and observational comparisons across antidiabetic classes.',
    closeness: 'Adjacent',
    relevanceScore: 68,
    relevanceRationale: 'Overlapping population and outcomes but different exposure classes included.'
  },
  {
    title: 'DPP-4 inhibitor use and cardiovascular risk in type 2 diabetes',
    year: 2021,
    pmid: '33445566',
    summary: 'Comparator-class safety and effectiveness review in real-world cohorts.',
    closeness: 'Adjacent',
    relevanceScore: 61,
    relevanceRationale: 'Relevant to comparator choice and background cardiovascular risk.'
  },
  {
    title: 'Emulating randomized trials with observational data in diabetes pharmacotherapy',
    year: 2020,
    pmid: '32001122',
    summary: 'Framework for index date, eligibility, and treatment strategies in EHR emulation.',
    closeness: 'Adjacent',
    relevanceScore: 58,
    relevanceRationale: 'Design methods applicable to the proposed TTE structure.'
  },
  {
    title: 'Cardiovascular outcome trials of GLP-1 receptor agonists: a systematic review',
    year: 2023,
    pmid: '37778899',
    summary: 'Synthesizes RCT evidence on GLP-1 RAs and MACE in high-risk diabetes populations.',
    closeness: 'Adjacent',
    relevanceScore: 55,
    relevanceRationale: 'RCT background for the same exposure-outcome relationship.'
  },
  {
    title: 'Measuring MACE in claims and EHR: code algorithms and validation',
    year: 2019,
    pmid: '30112233',
    summary: 'Defines composite MACE endpoints and phenotype algorithms in administrative data.',
    closeness: 'Distant',
    relevanceScore: 42,
    relevanceRationale: 'Outcome measurement context rather than direct therapeutic comparison.'
  },
  {
    title: 'Propensity score methods for comparative effectiveness in multi-site EHR networks',
    year: 2021,
    pmid: '32998877',
    summary: 'PSM guidance for active-comparator studies with high-dimensional covariates.',
    closeness: 'Distant',
    relevanceScore: 38,
    relevanceRationale: 'Analytic methods support; not a competing study question.'
  }
];

function buildHardcodedFallback(pico) {
  const exposure = pico?.exposure || 'the exposure';
  const comparator = pico?.comparator || 'the comparator';
  const priorWork = rankPriorWork(FALLBACK_PRIOR_WORK);

  return {
    priorWork,
    gap: enrichGapWithCitations(
      {
        clinicalImportance: [
          bullet(
            9,
            'MACE composite endpoints require validated phenotype algorithms in EHR data.',
            'Defines composite MACE endpoints and phenotype algorithms in administrative data.'
          ),
          bullet(
            2,
            'Cardiovascular outcomes dominate morbidity risk in adults with type 2 diabetes.',
            'Large observational study comparing GLP-1 agonist classes on major adverse cardiovascular events.'
          ),
          bullet(
            4,
            'Health systems need real-world evidence to compare incretin-based therapies.',
            'Methods paper describing TTE workflow, washout, and PSM in federated networks.'
          )
        ],
        priorKnowledge: [
          bullet(
            1,
            'Semaglutide versus DPP-4 inhibitors has been evaluated for MACE in TriNetX.',
            'TriNetX target trial emulation comparing GLP-1 RA to DPP-4i in adults with type 2 diabetes.'
          ),
          bullet(
            3,
            'Active-comparator new-user designs support antidiabetic cardiovascular comparisons.',
            'Active-comparator new-user design using federated EHR data.'
          ),
          bullet(
            2,
            'GLP-1 RA class effects on MACE have been reported in large observational cohorts.',
            'Large observational study comparing GLP-1 agonist classes on major adverse cardiovascular events.'
          ),
          bullet(
            6,
            'DPP-4 inhibitor cardiovascular profiles inform comparator selection in T2D studies.',
            'Comparator-class safety and effectiveness review in real-world cohorts.'
          ),
          bullet(
            8,
            'RCT syntheses establish background cardiovascular benefit with GLP-1 RAs.',
            'Synthesizes RCT evidence on GLP-1 RAs and MACE in high-risk diabetes populations.'
          )
        ],
        remainingGap: [
          multiBullet(
            [1, 3],
            `Explicit ${exposure} versus ${comparator} TTE with new-user washout is still sparse.`,
            {
              1: 'TriNetX target trial emulation comparing GLP-1 RA to DPP-4i in adults with type 2 diabetes.',
              3: 'Active-comparator new-user design using federated EHR data.'
            }
          ),
          multiBullet(
            [2, 4],
            'Few studies document reproducible PSM and hard MACE endpoints together in TriNetX.',
            {
              2: 'Large observational study comparing GLP-1 agonist classes on major adverse cardiovascular events.',
              4: 'Methods paper describing TTE workflow, washout, and PSM in federated networks.'
            }
          ),
          bullet(
            10,
            'Multi-site PSM guidance exists but is not consistently applied in overlapping T2D comparisons.',
            'PSM guidance for active-comparator studies with high-dimensional covariates.'
          )
        ]
      },
      priorWork
    ),
    noveltyFlag: 'adjacent',
    saturationFlag: false,
    whatIsKnown: 'GLP-1 receptor agonists and DPP-4 inhibitors have been compared for cardiovascular outcomes in several observational and RCT settings.',
    whatIsMissing: `No study has explicitly emulated a target trial comparing ${exposure} versus ${comparator} with new-user washout and hard MACE endpoints in the TriNetX federated network.`,
    gapStatement: `GLP-1 receptor agonists and DPP-4 inhibitors have been compared for cardiovascular outcomes in several observational and RCT settings. However, no study has explicitly emulated a target trial comparing ${exposure} versus ${comparator} with new-user washout and hard MACE endpoints in the TriNetX federated network.`,
    supportingPmids: priorWork.map((p) => p.pmid)
  };
}

// ---------------------------------------------------------------------------
// LLM-ONLY FALLBACK
// ---------------------------------------------------------------------------

async function checkNoveltyLLMFallback({ pico, studyType, therapeuticArea, rawIdea }) {
  console.warn('[noveltyAgent] Running LLM-only fallback — citations will not be verified');

  let parsed = null;
  try {
    parsed = await callLLM({
      system: NOVELTY_SYSTEM_PROMPT,
      user: JSON.stringify({ pico, studyType, therapeuticArea, rawIdea }, null, 2),
      responseFormat: 'json',
      maxTokens: 12000,
      temperature: 0.25
    });
  } catch {
    parsed = null;
  }

  const normalized = normalizeNoveltyResult(parsed, pico);
  const result = normalized || buildHardcodedFallback(pico);

  return {
    ...result,
    retrieval: {
      status: 'llm_fallback',
      warning: 'PubMed retrieval unavailable. Citations are LLM-generated and unverified.',
      papersReturned: result.priorWork?.length || 0,
      retrievedAt: new Date().toISOString()
    }
  };
}

// ---------------------------------------------------------------------------
// PIPELINE UTILITIES
// ---------------------------------------------------------------------------

function applyPipelineToMeta(retrievalMeta, pipelineResult) {
  retrievalMeta.papersRetrieved = pipelineResult.papers.length;
  retrievalMeta.cacheHits = pipelineResult.cacheHits;
  retrievalMeta.cacheMisses = pipelineResult.cacheMisses;
  retrievalMeta.efetchCount = pipelineResult.efetchCount;
  // Preserve per-query stats and frequency map for downstream saturation signal
  retrievalMeta.queryResults = pipelineResult.queryResults || [];
  retrievalMeta.pmidQueryCount = pipelineResult.pmidQueryCount || {};
  return pipelineResult.papers;
}

/**
 * Pre-synthesis saturation signal.
 * If more than 75% of queries hit their retmax cap AND ≥16 tier-1 papers exist,
 * the topic is almost certainly saturated in PubMed before the LLM even runs.
 */
function computeRetrievalSaturation(queryResults, filteredPapers) {
  const totalQueries = queryResults.length;
  if (totalQueries === 0) {
    return { queriesAtCap: 0, saturationRatio: 0, tier1Count: 0, preLLMSaturationFlag: false };
  }
  const queriesAtCap = queryResults.filter((q) => q.atCap).length;
  const saturationRatio = queriesAtCap / totalQueries;
  const tier1Count = (filteredPapers || []).filter((p) => (p.adjustedScore ?? p.heuristicScore) >= 0.65).length;
  const preLLMSaturationFlag = saturationRatio > 0.75 && tier1Count > 15;
  return { queriesAtCap, saturationRatio, tier1Count, preLLMSaturationFlag };
}

export function resolvePapersFromPmids(pmids = []) {
  const { hits, misses } = paperCache.partition(pmids);
  if (misses.length > 0) {
    throw new PaperCacheMissError(misses);
  }
  return hits;
}

// ---------------------------------------------------------------------------
// KEYWORD ANALYSIS — count keyword prevalence in retrieved papers
// ---------------------------------------------------------------------------

function countKeywordInText(keyword, text) {
  const normalized = String(keyword || '').trim().toLowerCase();
  if (!normalized || normalized.length < 3) return 0;
  const haystack = String(text || '').toLowerCase();
  let count = 0;
  let pos = 0;
  while ((pos = haystack.indexOf(normalized, pos)) !== -1) {
    count += 1;
    pos += normalized.length;
  }
  return count;
}

export function computeKeywordAnalysis(keywords, papers) {
  const clinical = keywords?.clinical || [];
  const paperTexts = (papers || []).map(
    (p) => `${p.title || ''} ${p.abstract || ''}`
  );
  const totalPapers = paperTexts.length || 1;

  const clinicalKeywordsFound = {};
  const clinicalKeywordsMissing = {};
  const noveltyIndicators = [];

  for (const kw of clinical) {
    let hits = 0;
    for (const text of paperTexts) {
      if (countKeywordInText(kw, text) > 0) hits += 1;
    }
    if (hits > 0) {
      clinicalKeywordsFound[kw] = hits;
    } else {
      clinicalKeywordsMissing[kw] = 0;
    }
    const ratio = hits / totalPapers;
    if (ratio <= 0.25) {
      noveltyIndicators.push(
        `${kw}: found in ${hits}/${totalPapers} papers (${ratio <= 0.15 ? 'novel' : 'limited coverage'})`
      );
    }
  }

  return {
    clinicalKeywordsFound,
    clinicalKeywordsMissing,
    noveltyIndicators: noveltyIndicators.slice(0, 8)
  };
}

// ---------------------------------------------------------------------------
// FETCH ABSTRACTS — used by proposal pipeline (Pass 0)
// Checks paperCache first; falls back to EFetch for misses.
// Returns papers shaped as { pmid, title, abstract, year, url }
// ---------------------------------------------------------------------------

export async function fetchAbstractsForPmids(pmids = []) {
  const { hits, misses } = paperCache.partition(pmids);
  if (misses.length) {
    try {
      const fetched = await fetchPapersForPmids(misses);
      paperCache.setMany(fetched);
      return [...hits, ...fetched].map(p => ({
        pmid: p.pmid,
        title: p.title || '',
        abstract: p.abstract || '',
        year: p.year,
        url: p.url || `https://pubmed.ncbi.nlm.nih.gov/${p.pmid}/`
      }));
    } catch (err) {
      console.warn('[noveltyAgent] fetchAbstractsForPmids EFetch failed:', err.message);
      return hits.map(p => ({
        pmid: p.pmid,
        title: p.title || '',
        abstract: p.abstract || '',
        year: p.year,
        url: p.url || `https://pubmed.ncbi.nlm.nih.gov/${p.pmid}/`
      }));
    }
  }
  return hits.map(p => ({
    pmid: p.pmid,
    title: p.title || '',
    abstract: p.abstract || '',
    year: p.year,
    url: p.url || `https://pubmed.ncbi.nlm.nih.gov/${p.pmid}/`
  }));
}

// ---------------------------------------------------------------------------
// RESEARCH STEP — PubMed retrieval
// ---------------------------------------------------------------------------

export async function researchNovelty({
  pico,
  keywords = null,
  studyType,
  therapeuticArea,
  existingPriorWork,
  rawIdea,
  onActivity
}) {
  const researchRunId = randomUUID();
  const emit = createActivityEmitter(onActivity);

  if (existingPriorWork?.length) {
    const knownPmids = existingPriorWork.map((p) => p.pmid).filter(Boolean).length;
    console.log(`[noveltyAgent] Re-search with ${knownPmids} known prior PMIDs`);
    emit(`Re-searching with ${knownPmids} known prior papers`);
  }

  const queries = buildPubMedQueries(pico, studyType, therapeuticArea, keywords);
  console.log(`[noveltyAgent] Built ${queries.length} PubMed queries`);
  emit(`Built ${queries.length} PubMed queries from your PICO`);

  let retrievedPapers = [];
  const retrievalMeta = {
    status: 'real',
    queriesUsed: queries.map((q) => q.label),
    researchRunId
  };

  try {
    const pipelineResult = await runESearchPipeline(queries, { onActivity });
    retrievedPapers = applyPipelineToMeta(retrievalMeta, pipelineResult);
    console.log(`[noveltyAgent] Retrieved ${retrievedPapers.length} papers from PubMed`);

    if (retrievedPapers.length === 0) {
      const broaderQueries = buildBroaderQueries(pico, studyType, therapeuticArea, keywords);
      console.log('[noveltyAgent] Zero results — retrying with broader queries');
      emit('No hits — retrying with broader queries (dropping comparator filter)');
      const broaderResult = await runESearchPipeline(broaderQueries, { onActivity });
      retrievedPapers = applyPipelineToMeta(retrievalMeta, broaderResult);
      retrievalMeta.queriesUsed = [
        ...retrievalMeta.queriesUsed,
        ...broaderQueries.map((q) => q.label)
      ];
    }
  } catch (err) {
    console.error('[noveltyAgent] PubMed retrieval failed, falling back to LLM-only:', err.message);
    emit(`PubMed retrieval failed — falling back to LLM-only (${err.message})`);
    const fallback = await checkNoveltyLLMFallback({ pico, studyType, therapeuticArea, rawIdea });
    return {
      researchRunId,
      retrievedPapers: [],
      filteredPapers: [],
      retrieval: { ...fallback.retrieval, researchRunId },
      llmFallback: fallback
    };
  }

  if (retrievedPapers.length === 0) {
    console.warn('[noveltyAgent] Zero papers retrieved, falling back to LLM-only');
    emit('No papers retrieved — using LLM-only fallback');
    const fallback = await checkNoveltyLLMFallback({ pico, studyType, therapeuticArea, rawIdea });
    return {
      researchRunId,
      retrievedPapers: [],
      filteredPapers: [],
      retrieval: { ...fallback.retrieval, researchRunId },
      llmFallback: fallback
    };
  }

  paperCache.setMany(retrievedPapers);

  // Attach cross-query frequency to each paper so the scorer can use it
  const pmidQueryCount = retrievalMeta.pmidQueryCount || {};
  const papersWithFrequency = retrievedPapers.map((p) => ({
    ...p,
    queryFrequency: pmidQueryCount[p.pmid] || 1
  }));

  emit('Scoring papers against PICO dimensions (intervention, outcome, comparator, RWE…)');
  const filteredPapers = filterAndTierPapers(papersWithFrequency, { pico, studyType, therapeuticArea });
  retrievalMeta.papersAfterFilter = filteredPapers.length;
  retrievalMeta.retrievedAt = new Date().toISOString();
  console.log(`[noveltyAgent] ${filteredPapers.length} papers after heuristic filter`);

  // Compute pre-synthesis saturation signal
  const retrievalStats = computeRetrievalSaturation(
    retrievalMeta.queryResults || [],
    filteredPapers
  );
  retrievalMeta.retrievalStats = retrievalStats;
  emit(
    `Heuristic filter: ${filteredPapers.length} papers kept (tier 1: ${retrievalStats.tier1Count})`
  );
  if (retrievalStats.preLLMSaturationFlag) {
    console.log('[noveltyAgent] preLLMSaturationFlag=true — topic appears saturated before synthesis');
    emit(
      `High retrieval density (${retrievalStats.queriesAtCap} queries at cap) — topic may be saturated`
    );
  }

  if (filteredPapers.length === 0) {
    console.warn('[noveltyAgent] Zero papers after filter, falling back to LLM-only');
    emit('No papers passed relevance filter — using LLM-only fallback');
    const fallback = await checkNoveltyLLMFallback({ pico, studyType, therapeuticArea, rawIdea });
    return {
      researchRunId,
      retrievedPapers,
      filteredPapers: [],
      retrieval: { ...fallback.retrieval, researchRunId, ...retrievalMeta },
      llmFallback: fallback
    };
  }

  return {
    researchRunId,
    retrievedPapers,
    filteredPapers,
    retrieval: retrievalMeta
  };
}

// ---------------------------------------------------------------------------
// SYNTHESIS STEP — ILC-weighted LLM synthesis
// NEW: accepts domainNarrative from A2 Historian
// NEW: uses deepseek-v4-pro explicitly via per-call model param
// NEW: outputs A3 fields (whatIsKnown, whatIsMissing, gapStatement, saturationFlag)
// ---------------------------------------------------------------------------

export async function synthesizeNovelty({
  pico,
  keywords = null,
  studyType,
  therapeuticArea,
  rawIdea,
  filteredPapers,
  researchRunId,
  retrievalMeta = {},
  domainNarrative = null,
  preLLMSaturationFlag = false,
  onActivity
}) {
  const runId = researchRunId || randomUUID();
  const emit = createActivityEmitter(onActivity);

  if (!filteredPapers?.length) {
    console.warn('[noveltyAgent] Zero papers to synthesize, falling back to LLM-only');
    emit('No papers to synthesize — using LLM-only fallback');
    const fallback = await checkNoveltyLLMFallback({ pico, studyType, therapeuticArea, rawIdea });
    return {
      researchRunId: runId,
      ...fallback,
      retrieval: {
        ...fallback.retrieval,
        ...retrievalMeta,
        researchRunId: runId
      }
    };
  }

  // Apply ILC weighting — Background/Method sentences prioritized in each abstract
  const { papers: llmPapers, papersSentToLLM, abstractTruncateLen } =
    preparePapersForLLM(filteredPapers);

  emit(
    `Synthesizing gap statement from ${papersSentToLLM} papers (conclusion sentences preserved)…`
  );

  // Build user payload — inject domain narrative as additional context if available
  const userPayload = {
    pico,
    studyType,
    therapeuticArea,
    rawIdea,
    retrievedPapers: llmPapers,
    ...(preLLMSaturationFlag && {
      retrievalNote:
        'RETRIEVAL STATISTICS: The majority of PubMed queries hit their maximum result cap and ' +
        'more than 15 tier-1 papers were retrieved. This strongly suggests the topic is saturated. ' +
        'Weight saturation evidence heavily when scoring papers and setting saturationFlag.'
    }),
    ...(keywords && {
      keywords: {
        clinical: keywords.clinical || [],
        methodological: keywords.methodological || [],
        mechanistic: keywords.mechanistic || []
      },
      keywordInstructions:
        'Use keywords to enhance gap analysis: note which clinical keywords are NEW (not found in prior studies). Rank relevance by keyword overlap.'
    }),
    ...(domainNarrative && {
      domainNarrative: {
        arcOfProgress: domainNarrative.arcOfProgress || '',
        establishedFindings: domainNarrative.establishedFindings || [],
        recentShifts: domainNarrative.recentShifts || [],
        openFrontier: domainNarrative.openFrontier || ''
      }
    })
  };

  const paperCaps = [papersSentToLLM, 15].filter(
    (cap, index, arr) => cap > 0 && arr.indexOf(cap) === index
  );

  let parsed = null;
  let lastErr = null;
  for (const paperCap of paperCaps) {
    const attemptPayload = {
      ...userPayload,
      retrievedPapers: llmPapers.slice(0, paperCap)
    };
    // #region agent log
    fetch('http://127.0.0.1:7755/ingest/0c5d1790-428f-49b1-985a-586adafd85fb',{method:'POST',headers:{'Content-Type':'application/json','X-Debug-Session-Id':'a96557'},body:JSON.stringify({sessionId:'a96557',location:'noveltyAgent.js:synthesize-pre',message:'Synthesis attempt',data:{paperCap,payloadChars:JSON.stringify(attemptPayload).length,abstractTruncateLen},timestamp:Date.now(),hypothesisId:'H4',runId:'post-fix'})}).catch(()=>{});
    // #endregion
    try {
      if (paperCap < papersSentToLLM) {
        emit(`Retrying synthesis with ${paperCap} papers (reduced set)…`);
      }
      parsed = await callLLM({
        system: NOVELTY_SYSTEM_PROMPT_V2,
        user: JSON.stringify(attemptPayload, null, 2),
        responseFormat: 'json',
        maxTokens: 12000,
        temperature: 0.2,
        model: 'deepseek-v4-pro'
      });
      // #region agent log
      fetch('http://127.0.0.1:7755/ingest/0c5d1790-428f-49b1-985a-586adafd85fb',{method:'POST',headers:{'Content-Type':'application/json','X-Debug-Session-Id':'a96557'},body:JSON.stringify({sessionId:'a96557',location:'noveltyAgent.js:synthesize-ok',message:'Synthesis parse succeeded',data:{paperCap,priorWorkCount:parsed?.priorWork?.length||0},timestamp:Date.now(),hypothesisId:'H5',runId:'post-fix'})}).catch(()=>{});
      // #endregion
      emit(`Gap synthesis complete — ${parsed?.priorWork?.length || 0} papers ranked`);
      break;
    } catch (err) {
      lastErr = err;
      console.warn(
        `[noveltyAgent] Synthesis attempt with ${paperCap} papers failed:`,
        err.message
      );
      // #region agent log
      fetch('http://127.0.0.1:7755/ingest/0c5d1790-428f-49b1-985a-586adafd85fb',{method:'POST',headers:{'Content-Type':'application/json','X-Debug-Session-Id':'a96557'},body:JSON.stringify({sessionId:'a96557',location:'noveltyAgent.js:synthesize-err',message:'Synthesis attempt failed',data:{paperCap,err:err?.message},timestamp:Date.now(),hypothesisId:'H1-H5',runId:'post-fix'})}).catch(()=>{});
      // #endregion
    }
  }

  if (!parsed) {
    console.warn(
      '[noveltyAgent] All synthesis attempts failed, falling back to LLM-only:',
      lastErr?.message
    );
    const fallback = await checkNoveltyLLMFallback({ pico, studyType, therapeuticArea, rawIdea });
    return {
      researchRunId: runId,
      ...fallback,
      retrieval: {
        ...fallback.retrieval,
        ...retrievalMeta,
        papersSentToLLM,
        abstractTruncateLen,
        researchRunId: runId,
        synthesisWarning: 'PubMed papers retrieved but structured synthesis failed; using LLM-only fallback.'
      }
    };
  }

  const adapted = validateAndAdaptOutput(parsed, filteredPapers);
  const normalized = normalizeNoveltyResult(adapted, pico);

  if (!normalized?.priorWork?.length) {
    console.warn('[noveltyAgent] No valid papers after citation validation, falling back to LLM-only');
    const fallback = await checkNoveltyLLMFallback({ pico, studyType, therapeuticArea, rawIdea });
    return {
      researchRunId: runId,
      ...fallback,
      retrieval: {
        ...fallback.retrieval,
        ...retrievalMeta,
        papersSentToLLM,
        abstractTruncateLen,
        researchRunId: runId
      }
    };
  }

  const keywordAnalysis = keywords
    ? computeKeywordAnalysis(keywords, filteredPapers)
    : null;

  return {
    researchRunId: runId,
    ...normalized,
    ...(keywordAnalysis && { keywordAnalysis }),
    retrieval: {
      ...retrievalMeta,
      papersSentToLLM,
      abstractTruncateLen,
      papersReturned: normalized.priorWork.length,
      ilcWeightingApplied: true,
      researchRunId: runId
    }
  };
}

// ---------------------------------------------------------------------------
// REFILTER + SYNTHESIZE (updated to thread domainNarrative)
// ---------------------------------------------------------------------------

export async function refilterAndSynthesize({
  pico,
  keywords = null,
  studyType,
  therapeuticArea,
  rawIdea,
  pmids,
  filteredPapers: directFiltered,
  researchRunId,
  domainNarrative = null,
  retrievalMeta = {},
  onActivity
}) {
  let filteredPapers = directFiltered;

  if (!filteredPapers?.length) {
    const retrievedPapers = resolvePapersFromPmids(pmids);
    filteredPapers = filterAndTierPapers(retrievedPapers, { pico, studyType, therapeuticArea });
  }

  const preLLMSaturationFlag =
    retrievalMeta?.retrievalStats?.preLLMSaturationFlag ?? false;

  return synthesizeNovelty({
    pico,
    keywords,
    studyType,
    therapeuticArea,
    rawIdea,
    filteredPapers,
    researchRunId,
    domainNarrative,
    retrievalMeta,
    preLLMSaturationFlag,
    onActivity
  });
}

// ---------------------------------------------------------------------------
// MONOLITHIC CHECK (updated to thread domainNarrative)
// ARCHIVED: This function combines researchNovelty + synthesizeNovelty in one call
// and is NOT imported or used anywhere. The app uses the two-step split flow via
// POST /api/novelty/research + POST /api/novelty/synthesize instead.
// Kept as reference for the combined/legacy path.
// ---------------------------------------------------------------------------

export async function checkNovelty({
  pico,
  studyType,
  therapeuticArea,
  rawIdea,
  existingPriorWork,
  domainNarrative = null   // NEW: optional A2 Historian output
}) {
  const cacheKey = buildCacheKey(pico, studyType, therapeuticArea);
  const cached = retrievalCache.get(cacheKey);
  if (cached) {
    console.log('[noveltyAgent] Cache hit:', cacheKey.slice(0, 50));
    return cached;
  }

  const research = await researchNovelty({
    pico,
    studyType,
    therapeuticArea,
    existingPriorWork,
    rawIdea
  });

  if (research.llmFallback) {
    return research.llmFallback;
  }

  let synthesis;
  try {
    synthesis = await synthesizeNovelty({
      pico,
      studyType,
      therapeuticArea,
      rawIdea,
      filteredPapers: research.filteredPapers,
      researchRunId: research.researchRunId,
      retrievalMeta: research.retrieval,
      domainNarrative
    });
  } catch (err) {
    throw err;
  }

  if (synthesis.retrieval?.status === 'llm_fallback') {
    return synthesis;
  }

  const result = {
    priorWork: synthesis.priorWork,
    gap: synthesis.gap,
    // A3 output fields
    whatIsKnown: synthesis.whatIsKnown,
    whatIsMissing: synthesis.whatIsMissing,
    gapStatement: synthesis.gapStatement,
    saturationFlag: synthesis.saturationFlag,
    supportingPmids: synthesis.supportingPmids,
    noveltyFlag: synthesis.noveltyFlag,
    noveltyScore: synthesis.noveltyScore,
    retrieval: {
      ...research.retrieval,
      ...synthesis.retrieval,
      papersReturned: synthesis.priorWork?.length || 0,
      retrievedAt: research.retrieval.retrievedAt || new Date().toISOString()
    }
  };

  retrievalCache.set(cacheKey, result);
  return result;
}
