import { callLLM, hasLLM } from './llmClient.js';
import { resolvePapersFromPmids, PaperCacheMissError } from './noveltyAgent.js';

const ELEMENT_LABELS = {
  P: 'Population',
  I: 'Intervention',
  C: 'Comparator',
  O: 'Outcome'
};

const NODE_SYSTEM_PROMPT = `You are a mentor guiding a graduate student through refining a clinical research question using PICO elements.
Return strict JSON only:
{
  "mentorText": "2-3 paragraphs of mentor prose with inline [Author Year] citations",
  "options": [
    {
      "index": 0,
      "label": "concise PICO element choice",
      "justification": "1-2 sentences why this direction is viable",
      "citedPaperPmids": ["pmid1", "pmid2"]
    }
  ]
}
Rules:
- Provide exactly 3 options spanning meaningful field variation for the current PICO element.
- mentorText must reference real papers from the input pool using [Author Year] inline citations.
- citedPaperPmids must only use PMIDs from the provided papers array (1-2 per option).
- Be specific to therapeutic area and study type. Do not invent PMIDs.`;

const DEEPENING_SYSTEM_PROMPT = `You are a mentor offering optional contextual deepening for a chosen PICO direction.
Return strict JSON only:
{
  "prompt": "question framing the deepening choice",
  "options": [
    { "index": 0, "label": "sub-choice", "description": "brief explanation" }
  ]
}
OR return null (JSON null) when deepening is not meaningful for this choice.
Provide 2-4 options when relevant.`;

function normalizeLlmJson(result) {
  if (result == null) return null;
  if (typeof result === 'object') return result;
  const cleaned = String(result).replace(/```json\n?|\n?```/g, '').trim();
  return JSON.parse(cleaned);
}

function formatPapersForPrompt(papers = []) {
  return papers.slice(0, 10).map((p) => ({
    pmid: p.pmid || p.id,
    title: p.title,
    authors: p.authors,
    year: p.year,
    abstract: (p.abstract || '').slice(0, 400)
  }));
}

function mapPaperToCited(paper) {
  const authors = paper.authors || paper.author || 'Unknown';
  const shortAuthors = String(authors).split(',')[0]?.trim() || authors;
  return {
    id: paper.pmid || paper.id,
    pmid: paper.pmid || paper.id,
    authors: shortAuthors,
    year: paper.year || new Date().getFullYear(),
    title: paper.title || '',
    doi: paper.doi || '',
    keyFinding: paper.summary || paper.relevanceRationale || ''
  };
}

function resolveOptionPapers(option, paperPool) {
  const pmids = option.citedPaperPmids || option.citedPapers?.map((p) => p.pmid || p.id) || [];
  const citedPapers = [];
  for (const pmid of pmids.slice(0, 3)) {
    const match = paperPool.find((p) => String(p.pmid || p.id) === String(pmid));
    if (match) citedPapers.push(mapPaperToCited(match));
  }
  return citedPapers;
}

function buildAncestorContext(ancestorPath = []) {
  if (!ancestorPath.length) return 'This is the root node — no prior locked choices.';
  return ancestorPath
    .map((step) => {
      const label = ELEMENT_LABELS[step.element] || step.element;
      const deep = step.deepeningLabel ? ` (deepening: ${step.deepeningLabel})` : '';
      return `- ${label}: ${step.choiceLabel}${deep}`;
    })
    .join('\n');
}

function fallbackNode(picoElement, paperPool = []) {
  const label = ELEMENT_LABELS[picoElement] || picoElement;
  const cite = (idx) => {
    const p = paperPool[idx];
    return p ? mapPaperToCited(p) : null;
  };
  const papers0 = [cite(0), cite(1)].filter(Boolean);
  const papers1 = [cite(2), cite(3)].filter(Boolean);
  const papers2 = [cite(4), cite(5)].filter(Boolean);
  return {
    mentorText: `Let's refine your ${label.toLowerCase()} based on the literature in your therapeutic area. Consider how prior studies frame this element and where your idea can add specificity.`,
    options: [
      { index: 0, label: `${label} option A`, justification: 'Grounded in common cohort definitions.', citedPapers: papers0 },
      { index: 1, label: `${label} option B`, justification: 'Narrows to a higher-risk subgroup.', citedPapers: papers1 },
      { index: 2, label: `${label} option C`, justification: 'Aligns with an adjacent evidence base.', citedPapers: papers2 }
    ]
  };
}

function fallbackDeepening(chosenOptionLabel) {
  return {
    prompt: `How would you like to specify "${chosenOptionLabel}" further?`,
    options: [
      { index: 0, label: 'Broader definition', description: 'Include a wider eligible cohort.' },
      { index: 1, label: 'Narrower definition', description: 'Restrict to a specific subgroup.' }
    ]
  };
}

export async function generateRefinementNode({
  picoElement,
  ancestorPath = [],
  studyType,
  therapeuticArea,
  rawIdea,
  pmids = []
}) {
  let paperPool = [];
  if (pmids.length) {
    paperPool = resolvePapersFromPmids(pmids);
  }

  if (!hasLLM()) {
    return fallbackNode(picoElement, paperPool);
  }

  const elementLabel = ELEMENT_LABELS[picoElement] || picoElement;
  const userPrompt = `Therapeutic area: ${JSON.stringify(therapeuticArea)}
Study type: ${studyType}
Student's rough idea: ${rawIdea}
Current PICO element to refine: ${elementLabel} (${picoElement})
Locked ancestral choices:
${buildAncestorContext(ancestorPath)}

Available papers (use only these PMIDs):
${JSON.stringify(formatPapersForPrompt(paperPool), null, 2)}

Generate mentor guidance and 3 refinement options for the ${elementLabel} element.`;

  let parsed = {};
  try {
    parsed = normalizeLlmJson(
      await callLLM({
        system: NODE_SYSTEM_PROMPT,
        user: userPrompt,
        responseFormat: 'json',
        maxTokens: 3000,
        temperature: 0.4
      })
    ) || {};
  } catch (err) {
    console.warn('[refinementAgent] LLM node generation failed, using fallback:', err.message);
    return fallbackNode(picoElement, paperPool);
  }
  const options = (parsed.options || []).slice(0, 3).map((opt, idx) => ({
    index: opt.index ?? idx,
    label: opt.label || '',
    justification: opt.justification || '',
    citedPapers: resolveOptionPapers(opt, paperPool)
  }));

  while (options.length < 3) {
    options.push({
      index: options.length,
      label: `Option ${options.length + 1}`,
      justification: '',
      citedPapers: []
    });
  }

  return {
    mentorText: parsed.mentorText || '',
    options
  };
}

export async function generateDeepening({
  chosenOptionLabel,
  picoElement,
  ancestorPath = [],
  studyType,
  therapeuticArea
}) {
  if (!hasLLM()) {
    return fallbackDeepening(chosenOptionLabel);
  }

  const elementLabel = ELEMENT_LABELS[picoElement] || picoElement;
  const userPrompt = `Therapeutic area: ${JSON.stringify(therapeuticArea)}
Study type: ${studyType}
Current PICO element: ${elementLabel}
Chosen direction: ${chosenOptionLabel}
Locked ancestral choices:
${buildAncestorContext(ancestorPath)}

Offer contextual deepening sub-choices for this direction, or null if not meaningful.`;

  let parsed;
  try {
    parsed = normalizeLlmJson(
      await callLLM({
        system: DEEPENING_SYSTEM_PROMPT,
        user: userPrompt,
        responseFormat: 'json',
        maxTokens: 1500,
        temperature: 0.3
      })
    );
  } catch (err) {
    console.warn('[refinementAgent] LLM deepening failed, using fallback:', err.message);
    return fallbackDeepening(chosenOptionLabel);
  }
  if (parsed === null) return null;
  if (!parsed?.options?.length) return null;

  return {
    prompt: parsed.prompt || 'Refine this choice further:',
    options: parsed.options.slice(0, 4).map((opt, idx) => ({
      index: opt.index ?? idx,
      label: opt.label || '',
      description: opt.description || ''
    }))
  };
}

export { PaperCacheMissError };
