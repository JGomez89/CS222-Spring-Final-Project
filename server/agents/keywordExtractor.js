import { callLLM } from './llmClient.js';
import { isOutcomeTerm, isInterventionTerm } from './picoFieldBlocklist.js';

const KEYWORD_SYSTEM_PROMPT = `You extract domain-specific keywords from a research question.
Return ONLY valid JSON. No prose.

TASK: Given a PICO question, extract 5–8 keywords per category that:
1. Appear in the PICO or are directly implied by it
2. Are specific enough to search PubMed/TriNetX but broad enough to capture the research space
3. Span clinical (disease, drugs, outcomes), methodological (design, stats), and mechanistic (pathways)

RULES:
- Clinical keywords: disease names, drug names (generic preferred), outcome terms, population descriptors
- Methodological: study design terms, statistical methods, data source types (EHR, claims, RWE)
- Mechanistic: biological pathways, drug targets, physiological processes, biomarkers
- Do NOT include obvious synonyms (e.g., don't list both "hypertension" and "high blood pressure")
- Do NOT include generic terms like "study", "patients", "analysis"
- For drug names, use generic name + class if available (e.g., "semaglutide (GLP-1 agonist)" not just "Ozempic")
- coverage fields must strictly reflect which PICO element each term belongs to:
  - intervention: drug names, device names, procedures
  - comparator: comparator drug names, active control
  - outcome: clinical endpoints, events, measurements
  - population: disease states, demographics, inclusion criteria

Return schema:
{
  "keywords": {
    "clinical": [string, ...],
    "methodological": [string, ...],
    "mechanistic": [string, ...]
  },
  "rationale": {
    "clinical": "...",
    "methodological": "...",
    "mechanistic": "..."
  },
  "coverage": {
    "population": [keywords covering P — disease states, demographics only],
    "intervention": [keywords covering I — drug/procedure names only],
    "comparator": [keywords covering C — comparator drug/procedure names only],
    "outcome": [keywords covering O — clinical endpoints and events only]
  },
  "confidenceMap": {
    "population": { "term": confidence_0_to_1, ... },
    "intervention": { "term": confidence_0_to_1, ... },
    "comparator": { "term": confidence_0_to_1, ... },
    "outcome": { "term": confidence_0_to_1, ... }
  }
}`;

function cleanList(value) {
  if (!Array.isArray(value)) return [];
  return value.map((k) => String(k || '').trim()).filter(Boolean);
}

function buildFallback(picoSeed, therapeuticArea) {
  const pico = picoSeed || {};
  const intervention = pico.intervention || pico.exposure || '';
  const comparator = pico.comparator || '';
  const outcome = pico.outcome || '';
  const population = pico.population || '';

  // Keep each PICO element in its correct field instead of dumping all into clinical
  const clinical = [
    population && population.length > 3 ? population : null,
    intervention && intervention.length > 3 ? intervention : null,
    comparator && comparator.length > 3 ? comparator : null,
    outcome && outcome.length > 3 ? outcome : null,
    therapeuticArea && therapeuticArea.length > 3 ? therapeuticArea : null,
  ]
    .filter(Boolean)
    .map((s) => String(s).trim());

  return {
    keywords: {
      clinical: [...new Set(clinical)].slice(0, 8),
      methodological: ['target trial emulation', 'real-world evidence'],
      mechanistic: []
    },
    rationale: {
      clinical: 'Derived from PICO elements as fallback.',
      methodological: 'Default observational design terms.',
      mechanistic: 'No mechanistic terms extracted.'
    },
    coverage: {
      population: population.length > 3 ? [population] : [],
      intervention: intervention.length > 3 ? [intervention] : [],
      comparator: comparator.length > 3 ? [comparator] : [],
      outcome: outcome.length > 3 ? [outcome] : []
    },
    confidenceMap: {
      population: population.length > 3 ? { [population]: 1.0 } : {},
      intervention: intervention.length > 3 ? { [intervention]: 1.0 } : {},
      comparator: comparator.length > 3 ? { [comparator]: 1.0 } : {},
      outcome: outcome.length > 3 ? { [outcome]: 1.0 } : {}
    },
    extractedAt: new Date().toISOString()
  };
}

function normalizeResult(parsed) {
  const keywords = parsed?.keywords || {};
  return {
    keywords: {
      clinical: cleanList(keywords.clinical),
      methodological: cleanList(keywords.methodological),
      mechanistic: cleanList(keywords.mechanistic)
    },
    rationale: {
      clinical: String(parsed?.rationale?.clinical || ''),
      methodological: String(parsed?.rationale?.methodological || ''),
      mechanistic: String(parsed?.rationale?.mechanistic || '')
    },
    coverage: {
      population: cleanList(parsed?.coverage?.population),
      intervention: cleanList(parsed?.coverage?.intervention),
      comparator: cleanList(parsed?.coverage?.comparator),
      outcome: cleanList(parsed?.coverage?.outcome)
    },
    confidenceMap: {
      population: parsed?.confidenceMap?.population || {},
      intervention: parsed?.confidenceMap?.intervention || {},
      comparator: parsed?.confidenceMap?.comparator || {},
      outcome: parsed?.confidenceMap?.outcome || {}
    },
    extractedAt: new Date().toISOString()
  };
}

/**
 * Post-extraction validation pass:
 * - Drop terms in each coverage field where confidenceMap value < 0.7
 * - Remove domain boundary violations (outcome terms in intervention, drug names in outcome)
 */
function validateExtractedKeywords(result) {
  const { coverage, confidenceMap } = result;
  const CONFIDENCE_THRESHOLD = 0.7;

  function filterField(field, crossCheck) {
    return (coverage[field] || []).filter((term) => {
      const conf = confidenceMap[field]?.[term];
      // If LLM gave a confidence, require >= threshold
      if (typeof conf === 'number' && conf < CONFIDENCE_THRESHOLD) return false;
      // Domain boundary enforcement
      if (crossCheck) return crossCheck(term);
      return true;
    });
  }

  return {
    ...result,
    coverage: {
      population: filterField('population', (t) => !isInterventionTerm(t) && !isOutcomeTerm(t)),
      intervention: filterField('intervention', (t) => !isOutcomeTerm(t)),
      comparator: filterField('comparator', (t) => !isOutcomeTerm(t)),
      outcome: filterField('outcome', (t) => !isInterventionTerm(t))
    }
  };
}

export async function extractKeywords({
  picoSeed,
  therapeuticArea,
  secondaryTherapeuticArea
}) {
  const area =
    typeof therapeuticArea === 'string'
      ? therapeuticArea
      : therapeuticArea?.primary || '';
  const secondary =
    typeof secondaryTherapeuticArea === 'string'
      ? secondaryTherapeuticArea
      : therapeuticArea?.secondary || secondaryTherapeuticArea || '';

  const userPayload = {
    picoSeed: picoSeed || {},
    therapeuticArea: area,
    secondaryTherapeuticArea: secondary,
    instructions:
      'Extract domain keywords across clinical, methodological, mechanistic categories. Populate coverage and confidenceMap with accurate PICO field assignments.'
  };

  try {
    const parsed = await callLLM({
      system: KEYWORD_SYSTEM_PROMPT,
      user: JSON.stringify(userPayload, null, 2),
      responseFormat: 'json',
      maxTokens: 1500,
      temperature: 0.7
    });

    if (
      parsed?.keywords?.clinical?.length ||
      parsed?.keywords?.methodological?.length ||
      parsed?.keywords?.mechanistic?.length
    ) {
      return validateExtractedKeywords(normalizeResult(parsed));
    }
  } catch {
    /* fallback below */
  }

  return buildFallback(picoSeed, area);
}
