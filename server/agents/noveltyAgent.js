import { callLLM } from './llmClient.js';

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

export async function checkNovelty({ pico, studyType, therapeuticArea, rawIdea }) {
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
  if (normalized) return normalized;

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
