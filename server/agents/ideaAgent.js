import { callLLM } from './llmClient.js';
import {
  THERAPEUTIC_AREAS,
  normalizeTherapeuticArea,
  suggestTherapeuticAreaFromIdea
} from './therapeuticAreas.js';

const AREA_LIST = THERAPEUTIC_AREAS.join(', ');

const IDEA_SYSTEM_PROMPT = `You are a clinical research assistant specializing in TriNetX target trial emulation studies.
Extract structured PICO elements and infer therapeutic area(s) from a rough research idea.
Return strict JSON:
{
  "population": "",
  "intervention": "",
  "comparator": "",
  "outcome": "",
  "therapeuticAreaPrimary": "",
  "therapeuticAreaSecondary": ""
}
therapeuticAreaPrimary and therapeuticAreaSecondary must be chosen from this list only: ${AREA_LIST}
Use specific clinical language. Do not invent cohort sizes. Study type is always target trial emulation (TTE).`;

function buildFallback(ideaInput) {
  const idea = String(ideaInput || '').trim();
  const suggested = suggestTherapeuticAreaFromIdea(idea);
  return {
    population: idea.includes('adult') ? idea.split('.')[0] : 'Adults meeting study inclusion criteria',
    intervention: 'Primary intervention from research idea',
    comparator: 'Active comparator treatment',
    outcome: 'Hard EHR-coded clinical outcome',
    therapeuticArea: {
      primary: suggested.primary,
      secondary: suggested.secondary
    }
  };
}

function buildResponse(parsed, ideaInput) {
  const suggested = suggestTherapeuticAreaFromIdea(ideaInput);
  return {
    population: parsed?.population || '',
    intervention: parsed?.intervention || parsed?.exposure || '',
    comparator: parsed?.comparator || '',
    outcome: parsed?.outcome || '',
    therapeuticArea: {
      primary:
        normalizeTherapeuticArea(parsed?.therapeuticAreaPrimary) || suggested.primary,
      secondary:
        normalizeTherapeuticArea(parsed?.therapeuticAreaSecondary) || suggested.secondary
    }
  };
}

export async function extractIdea({ ideaInput }) {
  const idea = String(ideaInput || '').trim();

  try {
    const parsed = await callLLM({
      system: IDEA_SYSTEM_PROMPT,
      user: `Research idea: ${idea}`,
      responseFormat: 'json'
    });

    if (parsed?.population || parsed?.intervention) {
      return buildResponse(parsed, idea);
    }
  } catch {
    /* fallback below */
  }

  return buildFallback(idea);
}
