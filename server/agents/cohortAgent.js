import { callLLM } from './llmClient.js';

const COHORT_PROMPT = `Suggest plain-language inclusion and exclusion criteria using DDPML categories.
Return strict JSON: { "inclusionSuggestions": ["..."], "exclusionSuggestions": ["..."] }
No ICD codes — plain language only.`;

export async function suggestCohort({ pico, studyType, therapeuticArea, designTemplate }) {
  let parsed = null;
  try {
    parsed = await callLLM({
      system: COHORT_PROMPT,
      user: JSON.stringify({ pico, studyType, therapeuticArea, designTemplate }),
      responseFormat: 'json'
    });
  } catch {
    parsed = null;
  }

  if (parsed?.inclusionSuggestions?.length) return parsed;

  return {
    inclusionSuggestions: [
      `Adults matching ${pico.population || 'study population'}`,
      `Incident ${pico.exposure || 'exposure'} during study period`,
      `Continuous enrollment ≥12 months before index`
    ],
    exclusionSuggestions: [
      'Prior exposure to comparator in washout window',
      'Missing index event date',
      'Pregnancy or hospice enrollment at index'
    ]
  };
}
