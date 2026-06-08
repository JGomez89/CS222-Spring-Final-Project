import { callLLM } from './llmClient.js';

const CONFOUNDER_PROMPT = `Classify each variable as confounder, mediator, or modifier for PSM planning.
Return strict JSON: { "classifications": [{ "variable": "", "type": "confounder"|"mediator"|"modifier", "rationale": "" }] }`;

export async function classifyConfounders({ pico, studyType, therapeuticArea, variableList }) {
  const seeds = variableList?.length
    ? variableList
    : ['Age', 'Sex', 'Charlson comorbidity index', 'Baseline medications', 'Prior hospitalizations'];

  let parsed = null;
  try {
    parsed = await callLLM({
      system: CONFOUNDER_PROMPT,
      user: JSON.stringify({ pico, studyType, therapeuticArea, variableList: seeds }),
      responseFormat: 'json'
    });
  } catch {
    parsed = null;
  }

  if (parsed?.classifications?.length) return parsed;

  return {
    classifications: seeds.map((variable, i) => ({
      variable,
      type: i < 4 ? 'confounder' : 'modifier',
      rationale: 'Default epidemiological classification for RWE studies.'
    }))
  };
}
