import { callLLM } from './llmClient.js';

const PIVOT_SYSTEM_PROMPT = `You help researchers find open gaps in TriNetX observational study design.
Given pinned and pivot PICO axes, return strict JSON:
{
  "variants": [
    {
      "id": "v1",
      "label": "",
      "spec": { "population": "", "exposure": "", "comparator": "", "outcome": "", "timeframe": "" },
      "noveltyFlag": "novel|adjacent|high",
      "measurabilityFlags": ["Capturable|Partial|Poor"],
      "rationale": ""
    }
  ]
}
Return 3-4 variants. Do not fabricate cohort sizes.`;

export async function generatePivotVariants({ pico, pinnedAxes, pivotAxes, priorWork, studyType }) {
  let parsed = null;
  try {
    parsed = await callLLM({
      system: PIVOT_SYSTEM_PROMPT,
      user: JSON.stringify({ pico, pinnedAxes, pivotAxes, priorWork, studyType }, null, 2),
      responseFormat: 'json'
    });
  } catch {
    parsed = null;
  }

  if (parsed?.variants?.length) return parsed;

  const pivoted = pivotAxes[0] || 'outcome';
  return {
    variants: [
      {
        id: 'v1',
        label: `Pivot ${pivoted}`,
        spec: { ...pico, [pivoted]: `Alternative ${pivoted} with lower prior-work overlap` },
        noveltyFlag: 'novel',
        measurabilityFlags: ['Capturable'],
        rationale: `Shifts the ${pivoted} axis while keeping pinned elements fixed.`
      },
      {
        id: 'v2',
        label: `Narrow population`,
        spec: { ...pico, population: `${pico.population} with additional eligibility restriction` },
        noveltyFlag: 'adjacent',
        measurabilityFlags: ['Partial'],
        rationale: 'Restricts population to reduce overlap with prior publications.'
      },
      {
        id: 'v3',
        label: `Extended timeframe`,
        spec: { ...pico, timeframe: '24-month follow-up with landmark analysis' },
        noveltyFlag: 'adjacent',
        measurabilityFlags: ['Capturable'],
        rationale: 'Different follow-up window may differentiate from published studies.'
      }
    ]
  };
}
