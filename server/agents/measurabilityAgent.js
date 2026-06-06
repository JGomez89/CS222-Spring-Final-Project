import { callLLM } from './llmClient.js';

const MEASURABILITY_SYSTEM_PROMPT = `You audit EHR variable capture quality for TriNetX studies.
Return strict JSON:
{
  "assessments": [
    {
      "variable": "",
      "category": "",
      "capture": "well|partial|poor",
      "rationale": "",
      "commonIssue": ""
    }
  ]
}
Do not fabricate cohort counts or patient numbers.`;

export async function assessMeasurability({ variables, studyType }) {
  let parsed = null;
  try {
    parsed = await callLLM({
      system: MEASURABILITY_SYSTEM_PROMPT,
      user: JSON.stringify({ variables, studyType }, null, 2),
      responseFormat: 'json'
    });
  } catch {
    parsed = null;
  }

  if (parsed?.assessments?.length) return parsed;

  return {
    assessments: variables.map((v) => {
      const isDemo = v.codeSystem === 'Demographics';
      const isSoft = /adherence|severity|ses|symptom/i.test(v.name);
      return {
        variable: v.name,
        category: v.category,
        capture: isSoft ? 'poor' : isDemo ? 'partial' : v.code ? 'well' : 'partial',
        rationale: isSoft
          ? 'Soft outcome or patient-reported measure with inconsistent EHR capture.'
          : v.code
            ? 'Structured code routinely recorded across participating HCOs.'
            : 'Present but may vary across health care organizations.',
        commonIssue: isSoft ? 'Consider proxy or limitation.' : ''
      };
    })
  };
}
