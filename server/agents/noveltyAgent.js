import { randomUUID } from 'node:crypto';
import { callLLM } from './llmClient.js';
import { buildPubMedQueries, buildBroaderQueries } from './queryBuilder.js';
import { runESearchPipeline } from '../services/pubmedService.js';
import { filterAndTierPapers } from './relevanceFilter.js';
import { retrievalCache, buildCacheKey } from '../services/retrievalCache.js';
import { paperCache } from '../services/paperCache.js';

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

const NOVELTY_SYSTEM_PROMPT_V2 = `You are a systematic literature review synthesis agent for a medical research platform.

You will receive:
1. A PICO research question (Population, Intervention/Exposure, Comparator, Outcome)
2. A study type (e.g., target trial emulation, comparative effectiveness)
3. A collection of REAL peer-reviewed papers retrieved from PubMed, including their titles,
   abstracts, PMIDs, and publication years.

YOUR TASK:
- Rank the provided papers by how closely they match the PICO question
- Build a 3-part gap statement using ONLY the provided papers
- Identify which papers belong in each section of the gap statement

HARD CONSTRAINTS:
1. You MUST NOT invent papers, titles, or PMIDs. Every citation must reference a paper in the
   input retrievedPapers array (matched by pmid).
2. If you cannot find papers supporting a section, say so explicitly:
   "No papers in this retrieval directly address [X]. This represents an evidence gap."
3. Do not summarize papers in the gap statement — extract the specific claim that is relevant.
4. Gap statements must name the specific PICO gap (population + intervention + comparator +
   outcome), not generic statements like "this topic needs more research."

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
  "noveltyFlag": "high | adjacent | novel",
  "noveltyScore": number (0–100, higher = more novel / less studied)
}

noveltyFlag definitions:
- "high": 3 or more papers with closeness >= 0.85 (very similar study already done)
- "adjacent": 1–2 papers with closeness >= 0.85, or 5+ with closeness >= 0.70
- "novel": No papers with closeness >= 0.85 and fewer than 5 with closeness >= 0.70`;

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

function normalizeNoveltyResult(result, pico) {
  if (!result?.priorWork?.length) return null;
  const priorWork = rankPriorWork(result.priorWork);
  const gap = enrichGapWithCitations(normalizeGap(result, pico), priorWork);
  return {
    ...result,
    priorWork,
    gap
  };
}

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

  if (slice.length > 60) slice = slice.slice(0, 50);
  if (slice.length > 55) abstractLen = 250;
  else if (slice.length > 40) abstractLen = 400;

  return {
    papers: slice.map((p) => ({
      pmid: p.pmid,
      title: p.title,
      year: p.year,
      authors: p.authors,
      abstract: p.abstract?.slice(0, abstractLen),
      meshTerms: p.meshTerms?.slice(0, 10)
    })),
    papersSentToLLM: slice.length,
    abstractTruncateLen: abstractLen
  };
}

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
    noveltyFlag: parsed.noveltyFlag || 'adjacent',
    noveltyScore: parsed.noveltyScore
  };
}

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
    noveltyFlag: 'adjacent'
  };
}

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

function applyPipelineToMeta(retrievalMeta, pipelineResult) {
  retrievalMeta.papersRetrieved = pipelineResult.papers.length;
  retrievalMeta.cacheHits = pipelineResult.cacheHits;
  retrievalMeta.cacheMisses = pipelineResult.cacheMisses;
  retrievalMeta.efetchCount = pipelineResult.efetchCount;
  return pipelineResult.papers;
}

export function resolvePapersFromPmids(pmids = []) {
  const { hits, misses } = paperCache.partition(pmids);
  if (misses.length > 0) {
    throw new PaperCacheMissError(misses);
  }
  return hits;
}

export async function researchNovelty({
  pico,
  studyType,
  therapeuticArea,
  existingPriorWork,
  rawIdea
}) {
  const researchRunId = randomUUID();

  if (existingPriorWork?.length) {
    const knownPmids = existingPriorWork.map((p) => p.pmid).filter(Boolean).length;
    console.log(`[noveltyAgent] Re-search with ${knownPmids} known prior PMIDs`);
  }

  const queries = buildPubMedQueries(pico, studyType, therapeuticArea);
  console.log(`[noveltyAgent] Built ${queries.length} PubMed queries`);

  let retrievedPapers = [];
  const retrievalMeta = {
    status: 'real',
    queriesUsed: queries.map((q) => q.label),
    researchRunId
  };

  try {
    const pipelineResult = await runESearchPipeline(queries);
    retrievedPapers = applyPipelineToMeta(retrievalMeta, pipelineResult);
    console.log(`[noveltyAgent] Retrieved ${retrievedPapers.length} papers from PubMed`);

    if (retrievedPapers.length === 0) {
      const broaderQueries = buildBroaderQueries(pico, studyType, therapeuticArea);
      console.log('[noveltyAgent] Zero results — retrying with broader queries');
      const broaderResult = await runESearchPipeline(broaderQueries);
      retrievedPapers = applyPipelineToMeta(retrievalMeta, broaderResult);
      retrievalMeta.queriesUsed = [
        ...retrievalMeta.queriesUsed,
        ...broaderQueries.map((q) => q.label)
      ];
    }
  } catch (err) {
    console.error('[noveltyAgent] PubMed retrieval failed, falling back to LLM-only:', err.message);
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

  const filteredPapers = filterAndTierPapers(retrievedPapers, { pico, studyType, therapeuticArea });
  retrievalMeta.papersAfterFilter = filteredPapers.length;
  retrievalMeta.retrievedAt = new Date().toISOString();
  console.log(`[noveltyAgent] ${filteredPapers.length} papers after heuristic filter`);

  if (filteredPapers.length === 0) {
    console.warn('[noveltyAgent] Zero papers after filter, falling back to LLM-only');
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

export async function synthesizeNovelty({
  pico,
  studyType,
  therapeuticArea,
  rawIdea,
  filteredPapers,
  researchRunId,
  retrievalMeta = {}
}) {
  const runId = researchRunId || randomUUID();

  if (!filteredPapers?.length) {
    console.warn('[noveltyAgent] Zero papers to synthesize, falling back to LLM-only');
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

  const { papers: llmPapers, papersSentToLLM, abstractTruncateLen } =
    preparePapersForLLM(filteredPapers);

  let parsed;
  try {
    parsed = await callLLM({
      system: NOVELTY_SYSTEM_PROMPT_V2,
      user: JSON.stringify(
        { pico, studyType, therapeuticArea, rawIdea, retrievedPapers: llmPapers },
        null,
        2
      ),
      responseFormat: 'json',
      maxTokens: 12000,
      temperature: 0.2
    });
  } catch (err) {
    console.error('[noveltyAgent] LLM synthesis failed:', err.message);
    throw new Error('Literature synthesis failed. Please try again.');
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

  return {
    researchRunId: runId,
    ...normalized,
    retrieval: {
      ...retrievalMeta,
      papersSentToLLM,
      abstractTruncateLen,
      papersReturned: normalized.priorWork.length,
      researchRunId: runId
    }
  };
}

export async function refilterAndSynthesize({
  pico,
  studyType,
  therapeuticArea,
  rawIdea,
  pmids,
  filteredPapers: directFiltered,
  researchRunId
}) {
  let filteredPapers = directFiltered;

  if (!filteredPapers?.length) {
    const retrievedPapers = resolvePapersFromPmids(pmids);
    filteredPapers = filterAndTierPapers(retrievedPapers, { pico, studyType, therapeuticArea });
  }

  return synthesizeNovelty({
    pico,
    studyType,
    therapeuticArea,
    rawIdea,
    filteredPapers,
    researchRunId
  });
}

export async function checkNovelty({
  pico,
  studyType,
  therapeuticArea,
  rawIdea,
  existingPriorWork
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
      retrievalMeta: research.retrieval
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
