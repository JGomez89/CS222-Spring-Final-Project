import { callLLM } from './llmClient.js';

const FEASIBILITY_PROMPT = `You estimate whether a proposed TriNetX cohort is large enough for meaningful analysis.
Return strict JSON: { "estimate": "qualitative range description", "feasibilityFlag": "viable"|"marginal"|"narrow", "rationale": "" }
Do NOT invent specific patient counts as if from live TriNetX data. Use qualitative language only.`;

export async function estimateFeasibility({ pico, studyType, therapeuticArea }) {
  let parsed = null;
  try {
    parsed = await callLLM({
      system: FEASIBILITY_PROMPT,
      user: JSON.stringify({ pico, studyType, therapeuticArea }),
      responseFormat: 'json'
    });
  } catch {
    parsed = null;
  }

  if (parsed?.feasibilityFlag) return parsed;

  return {
    estimate: `Based on ${therapeuticArea?.primary || 'general'} EHR data, this exposure-outcome pair likely yields a moderate cohort suitable for exploratory analysis.`,
    feasibilityFlag: 'marginal',
    rationale: 'LLM fallback estimate — validate cohort size in TriNetX before analysis.'
  };
}
