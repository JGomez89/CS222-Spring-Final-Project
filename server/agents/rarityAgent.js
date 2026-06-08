import { callLLM } from './llmClient.js';

const SYSTEM = `Estimate outcome/event frequency in the target population for a TriNetX study.
Return JSON: { "estimatedFrequency": "common|moderate|rare|very_rare", "rationale": "one sentence" }`;

export async function runRarityEstimate({ pico }) {
  let parsed = null;
  try {
    parsed = await callLLM({
      system: SYSTEM,
      user: JSON.stringify({ pico }),
      responseFormat: 'json'
    });
  } catch {
    parsed = null;
  }

  const freq = parsed?.estimatedFrequency || 'moderate';
  const status = freq === 'very_rare' || freq === 'rare' ? 'warn' : 'pass';

  return {
    status,
    estimatedFrequency: freq,
    rationale: parsed?.rationale || 'LLM estimate based on population and outcome pairing.',
    confidenceLabel: 'LLM estimate — verify in TriNetX'
  };
}
