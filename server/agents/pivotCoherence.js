import { callLLM } from './llmClient.js';

const COHERENCE_SYSTEM_PROMPT = `You validate clinical coherence of TriNetX PICO variants.
Return strict JSON:
{
  "variants": [
    { "id": "v1", "conflicts": ["exposure", "comparator"] }
  ]
}

Rules:
- For each variant, list P/I/C/O keys that are clinically incoherent with the other fields or inappropriate for the therapeutic area.
- Use only these conflict keys: population, exposure, comparator, outcome.
- Return an empty conflicts array when the variant is coherent.
- Do not flag stylistic differences; only clinical conflicts (e.g., off-label drug in population, incompatible comparator).`;

export async function validatePivotCoherence(variants, pico, therapeuticArea) {
  if (!variants?.length) return variants;

  let parsed = null;
  try {
    parsed = await callLLM({
      system: COHERENCE_SYSTEM_PROMPT,
      user: JSON.stringify(
        {
          baselinePico: pico,
          therapeuticArea,
          variants: variants.map((v) => ({
            id: v.id,
            spec: v.spec
          }))
        },
        null,
        2
      ),
      responseFormat: 'json',
      maxTokens: 2000,
      temperature: 0.1
    });
  } catch {
    parsed = null;
  }

  const conflictMap = new Map(
    (parsed?.variants || []).map((item) => [String(item.id), item.conflicts || []])
  );

  return variants.map((variant) => ({
    ...variant,
    coherenceConflicts: (conflictMap.get(String(variant.id)) || []).filter((key) =>
      ['population', 'exposure', 'comparator', 'outcome'].includes(key)
    )
  }));
}
