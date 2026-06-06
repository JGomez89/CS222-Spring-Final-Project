import { callLLM } from './llmClient.js';

const CODE_SYSTEM_PROMPT = `You suggest clinical codes for TriNetX EHR queries.
Return strict JSON:
{
  "suggestions": [
    { "code": "", "system": "RxNorm|ICD-10-CM|CPT|LOINC|ATC", "label": "", "captureQuality": "well|partial|poor" }
  ]
}
Suggest 2-4 realistic codes. Do not fabricate patient counts.`;

export async function suggestCodes({ fieldType, description, pico }) {
  let parsed = null;
  try {
    parsed = await callLLM({
      system: CODE_SYSTEM_PROMPT,
      user: JSON.stringify({ fieldType, description, pico }, null, 2),
      responseFormat: 'json'
    });
  } catch {
    parsed = null;
  }

  if (parsed?.suggestions?.length) return parsed;

  const fallback = {
    exposure: [
      { code: '1991302', system: 'RxNorm', label: 'semaglutide', captureQuality: 'well' },
      { code: '475968', system: 'RxNorm', label: 'liraglutide', captureQuality: 'well' }
    ],
    outcome: [
      { code: 'I21', system: 'ICD-10-CM', label: 'Acute myocardial infarction', captureQuality: 'well' }
    ],
    confounder: [
      { code: 'E11', system: 'ICD-10-CM', label: 'Type 2 diabetes mellitus', captureQuality: 'well' }
    ]
  };

  return {
    suggestions: fallback[fieldType] || fallback.exposure
  };
}
