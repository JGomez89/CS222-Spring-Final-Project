import axios from 'axios';

const api = axios.create({ baseURL: '/api', headers: { 'Content-Type': 'application/json' } });

export async function postJson(path, body) {
  const { data } = await api.post(path, body);
  return data;
}

export async function getJson(path) {
  const { data } = await api.get(path);
  return data;
}

export const apiClient = {
  getLlmStatus: () => getJson('/llm/status'),
  setLlmModel: (model) => postJson('/llm/model', { model }),
  connectLlm: () => postJson('/llm/connect', {}),
  disconnectLlm: () => postJson('/llm/disconnect', {}),
  testLlmConnection: () => postJson('/llm/test', {}),
  extractPico: (body) => postJson('/pico/extract', body),
  extractPicoField: (body) => postJson('/pico/extract-field', body),
  reviewPico: (body) => postJson('/pico/review', body),
  checkNovelty: (body) => postJson('/novelty/check', body),
  noveltyResearch: (body) => postJson('/novelty/research', body),
  noveltySynthesize: (body) => postJson('/novelty/synthesize', body),
  refinementNode: (body) => postJson('/refinement/node', body),
  refinementDeepening: (body) => postJson('/refinement/deepening', body),
  estimateFeasibility: (body) => postJson('/feasibility/estimate', body),
  generatePivot: (body) => postJson('/pivot/generate', body),
  previewPivot: (body) => postJson('/pivot/preview', body),
  suggestPivotPrompt: (body) => postJson('/pivot/suggestPrompt', body),
  matchTemplate: (body) => postJson('/template/match', body),
  classifyConfounders: (body) => postJson('/confounders/classify', body),
  suggestCohort: (body) => postJson('/cohort/suggest', body),
  suggestCodes: (body) => postJson('/codes/suggest', body),
  assessMeasurability: (body) => postJson('/measurability/assess', body),
  generateBackground: (body) => postJson('/proposal/background', body),
  generateMethods: (body) => postJson('/proposal/methods', body),
  generateBroaderImpact: (body) => postJson('/proposal/broaderimpact', body),
  gradeRubric: (body) => postJson('/rubric/grade', body),
  panelSummary: (body) => postJson('/panel/summary', body),
  panelCoherency: (body) => postJson('/panel/checks/coherency', body),
  panelCodeValidity: (body) => postJson('/panel/checks/feasibility/codes', body),
  panelRarity: (body) => postJson('/panel/checks/feasibility/rarity', body),
  panelNovelty: (body) => postJson('/panel/checks/novelty', body),
  panelNoveltySynthesize: (body) => postJson('/panel/checks/novelty/synthesize', body),
  panelDesignReadiness: (body) => postJson('/panel/checks/design-readiness', body),
  panelSpecificity: (body) => postJson('/panel/checks/specificity', body),
  panelTemporalSpecificity: (body) => postJson('/panel/checks/temporal-specificity', body),
  panelRubric: (body) => postJson('/panel/checks/rubric', body),
  generateDiagram: (body) => postJson('/diagram/generate', body),
  exportPdf: (body) => postJson('/export/pdf', body, { responseType: 'blob' })
};
