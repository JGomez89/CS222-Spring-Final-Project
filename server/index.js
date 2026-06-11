import 'dotenv/config';
import cors from 'cors';
import express from 'express';
import { suggestCodes } from './agents/codeAgent.js';
import { suggestCohort } from './agents/cohortAgent.js';
import { classifyConfounders } from './agents/confounderAgent.js';
import { generateDiagram } from './agents/diagramAgent.js';
import { estimateFeasibility } from './agents/feasibilityAgent.js';
import { assessMeasurability } from './agents/measurabilityAgent.js';
import { checkNovelty, researchNovelty, refilterAndSynthesize, PaperCacheMissError } from './agents/noveltyAgent.js';
import { generateRefinementNode, generateDeepening } from './agents/refinementAgent.js';
import { extractPico, extractPicoField } from './agents/picoAgent.js';
import { reviewPico } from './agents/picoReviewAgent.js';
import { generatePivotVariants } from './agents/pivotAgent.js';
import { previewPivot } from './agents/pivotPreviewAgent.js';
import { suggestPivotPrompt } from './agents/pivotPromptAgent.js';
import {
  generateBackground,
  generateBroaderImpact,
  generateMethods,
  generateProposal as generateTriNetXProposal
} from './agents/proposalAgent.js';
import { classifyCoreSC } from './agents/corescAgent.js';
import { gradeProposal } from './agents/rubricAgent.js';
import { runCoherencyCheck } from './agents/coherencyAgent.js';
import { runCodeValidityCheck } from './agents/codeValidityAgent.js';
import { runRarityEstimate } from './agents/rarityAgent.js';
import { generatePanelSummary } from './agents/panelSummaryAgent.js';
import { adaptNoveltyCheck, adaptNoveltyFromRaw } from './panel/adaptNovelty.js';
import { computeDesignReadiness } from './panel/designReadiness.js';
import { adaptRubricCheck } from './panel/adaptRubric.js';
import { runSpecificityCheck } from './agents/specificityAgent.js';
import { runTemporalSpecificityCheck } from './agents/temporalSpecificityAgent.js';
import { matchTemplate } from './agents/templateAgent.js';
import { proposalLatexToPdf } from './pdfExport.js';
import {
  answerAgentQuestion,
  generateProposal,
  startAgentSession
} from './proposalGenerator.js';
import {
  connectLlm,
  disconnectLlm,
  getLlmStatus,
  hasEffectiveLLM,
  setLlmModel,
  testLlmConnection
} from './llmConfig.js';

const app = express();
const port = Number(process.env.PORT || 8787);

app.use(cors({ origin: process.env.CORS_ORIGIN || true }));
app.use(express.json({ limit: '2mb' }));

app.get('/api/health', (_request, response) => {
  response.json({
    ok: true,
    mode: hasEffectiveLLM() ? 'api-ready' : 'local-fallback'
  });
});

app.get('/api/llm/status', (_request, response) => {
  response.json(getLlmStatus());
});

app.post('/api/llm/model', (request, response) => {
  try {
    const { model } = request.body || {};
    response.json(setLlmModel(model));
  } catch (error) {
    response.status(400).json({ error: error.message });
  }
});

app.post('/api/llm/connect', (_request, response) => {
  try {
    response.json(connectLlm());
  } catch (error) {
    response.status(400).json({ error: error.message });
  }
});

app.post('/api/llm/disconnect', (_request, response) => {
  response.json(disconnectLlm());
});

app.post('/api/llm/test', async (_request, response) => {
  try {
    response.json(await testLlmConnection());
  } catch (error) {
    response.status(500).json({ error: error.message });
  }
});

app.post('/api/pico/extract', async (request, response) => {
  try {
    const { studyType, therapeuticArea, rawIdea, regenerate } = request.body || {};
    if (!String(rawIdea || '').trim()) {
      response.status(400).json({ error: 'rawIdea is required.' });
      return;
    }
    response.json(await extractPico({
      studyType,
      therapeuticArea,
      rawIdea,
      regenerate: Boolean(regenerate)
    }));
  } catch (error) {
    response.status(500).json({ error: 'PICO extraction failed.', detail: error.message });
  }
});

app.post('/api/pico/extract-field', async (request, response) => {
  try {
    const { field, rawIdea, studyType, therapeuticArea, pico } = request.body || {};
    if (!field) {
      response.status(400).json({ error: 'field is required.' });
      return;
    }
    response.json(await extractPicoField({ field, rawIdea, studyType, therapeuticArea, pico }));
  } catch (error) {
    response.status(500).json({ error: 'PICO field extraction failed.', detail: error.message });
  }
});

app.post('/api/pico/review', async (request, response) => {
  try {
    const { pico, gap, studyType, rawIdea, priorWork } = request.body || {};
    response.json(await reviewPico({ pico, gap, studyType, rawIdea, priorWork }));
  } catch (error) {
    response.status(500).json({ error: 'PICO review failed.', detail: error.message });
  }
});

app.post('/api/novelty/check', async (request, response) => {
  try {
    response.json(await checkNovelty(request.body || {}));
  } catch (error) {
    response.status(500).json({ error: 'Novelty check failed.', detail: error.message });
  }
});

app.post('/api/novelty/research', async (request, response) => {
  try {
    const body = request.body || {};
    const result = await researchNovelty(body);
    if (result.llmFallback) {
      response.json({
        researchRunId: result.researchRunId,
        retrievedPapers: result.retrievedPapers,
        filteredPapers: result.filteredPapers,
        retrieval: result.retrieval,
        llmFallback: true
      });
      return;
    }
    response.json({
      researchRunId: result.researchRunId,
      retrievedPapers: result.retrievedPapers,
      filteredPapers: result.filteredPapers,
      retrieval: result.retrieval
    });
  } catch (error) {
    response.status(500).json({ error: 'Novelty research failed.', detail: error.message });
  }
});

app.post('/api/novelty/synthesize', async (request, response) => {
  try {
    const body = request.body || {};
    const { filteredPapers, pmids, ...rest } = body;
    const result = await refilterAndSynthesize({
      ...rest,
      pmids,
      filteredPapers
    });
    response.json(result);
  } catch (error) {
    if (error instanceof PaperCacheMissError) {
      response.status(400).json({
        error: error.message,
        missingPmids: error.missingPmids
      });
      return;
    }
    response.status(500).json({ error: 'Novelty synthesis failed.', detail: error.message });
  }
});

app.post('/api/refinement/node', async (request, response) => {
  try {
    const { picoElement, ancestorPath, studyType, therapeuticArea, rawIdea, pmids } = request.body || {};
    if (!picoElement) {
      response.status(400).json({ error: 'picoElement is required.' });
      return;
    }
    const result = await generateRefinementNode({
      picoElement,
      ancestorPath,
      studyType,
      therapeuticArea,
      rawIdea,
      pmids: pmids || []
    });
    // #region agent log
    fetch('http://127.0.0.1:7755/ingest/0c5d1790-428f-49b1-985a-586adafd85fb',{method:'POST',headers:{'Content-Type':'application/json','X-Debug-Session-Id':'0ea5cd'},body:JSON.stringify({sessionId:'0ea5cd',location:'server/index.js:refinement/node',message:'Node generated',data:{picoElement,optionsCount:result?.options?.length||0,mentorTextLen:result?.mentorText?.length||0,pmidsCount:(pmids||[]).length},timestamp:Date.now(),hypothesisId:'H4'})}).catch(()=>{});
    // #endregion
    response.json(result);
  } catch (error) {
    if (error instanceof PaperCacheMissError) {
      response.status(400).json({ error: error.message, missingPmids: error.missingPmids });
      return;
    }
    response.status(500).json({ error: 'Refinement node generation failed.', detail: error.message });
  }
});

app.post('/api/refinement/deepening', async (request, response) => {
  try {
    const { chosenOptionLabel, picoElement, ancestorPath, studyType, therapeuticArea } = request.body || {};
    if (!chosenOptionLabel || !picoElement) {
      response.status(400).json({ error: 'chosenOptionLabel and picoElement are required.' });
      return;
    }
    const result = await generateDeepening({
      chosenOptionLabel,
      picoElement,
      ancestorPath,
      studyType,
      therapeuticArea
    });
    response.json({ deepening: result });
  } catch (error) {
    response.status(500).json({ error: 'Deepening generation failed.', detail: error.message });
  }
});

app.post('/api/feasibility/estimate', async (request, response) => {
  try {
    response.json(await estimateFeasibility(request.body || {}));
  } catch (error) {
    response.status(500).json({ error: 'Feasibility estimate failed.', detail: error.message });
  }
});

app.post('/api/pivot/generate', async (request, response) => {
  try {
    response.json(await generatePivotVariants(request.body || {}));
  } catch (error) {
    response.status(500).json({ error: 'Pivot generation failed.', detail: error.message });
  }
});

app.post('/api/pivot/preview', async (request, response) => {
  try {
    response.json(await previewPivot(request.body || {}));
  } catch (error) {
    response.status(500).json({ error: 'Pivot preview failed.', detail: error.message });
  }
});

app.post('/api/pivot/suggestPrompt', async (request, response) => {
  try {
    response.json(await suggestPivotPrompt(request.body || {}));
  } catch (error) {
    response.status(500).json({ error: 'Pivot prompt suggestion failed.', detail: error.message });
  }
});

app.post('/api/template/match', async (request, response) => {
  try {
    response.json(await matchTemplate(request.body || {}));
  } catch (error) {
    response.status(500).json({ error: 'Template match failed.', detail: error.message });
  }
});

app.post('/api/confounders/classify', async (request, response) => {
  try {
    response.json(await classifyConfounders(request.body || {}));
  } catch (error) {
    response.status(500).json({ error: 'Confounder classification failed.', detail: error.message });
  }
});

app.post('/api/cohort/suggest', async (request, response) => {
  try {
    response.json(await suggestCohort(request.body || {}));
  } catch (error) {
    response.status(500).json({ error: 'Cohort suggestion failed.', detail: error.message });
  }
});

app.post('/api/codes/suggest', async (request, response) => {
  try {
    response.json(await suggestCodes(request.body || {}));
  } catch (error) {
    response.status(500).json({ error: 'Code suggestion failed.', detail: error.message });
  }
});

app.post('/api/measurability/assess', async (request, response) => {
  try {
    const { variables } = request.body || {};
    if (!Array.isArray(variables) || !variables.length) {
      response.status(400).json({ error: 'variables array is required.' });
      return;
    }
    response.json(await assessMeasurability(request.body || {}));
  } catch (error) {
    response.status(500).json({ error: 'Measurability assessment failed.', detail: error.message });
  }
});

app.post('/api/proposal/background', async (request, response) => {
  try {
    response.json(await generateBackground(request.body || {}));
  } catch (error) {
    response.status(500).json({ error: 'Background generation failed.', detail: error.message });
  }
});

app.post('/api/proposal/methods', async (request, response) => {
  try {
    response.json(await generateMethods(request.body || {}));
  } catch (error) {
    response.status(500).json({ error: 'Methods generation failed.', detail: error.message });
  }
});

app.post('/api/proposal/broaderimpact', async (request, response) => {
  try {
    response.json(await generateBroaderImpact(request.body || {}));
  } catch (error) {
    response.status(500).json({ error: 'Broader impact generation failed.', detail: error.message });
  }
});

app.post('/api/proposal/generate', async (request, response) => {
  try {
    response.json(await generateTriNetXProposal(request.body || {}));
  } catch (error) {
    response.status(500).json({ error: 'Proposal generation failed.', detail: error.message });
  }
});

app.post('/api/panel/summary', async (request, response) => {
  try {
    const { pico, coherencyCriteria, specificityDimensions } = request.body || {};
    response.json(await generatePanelSummary({ pico, coherencyCriteria, specificityDimensions }));
  } catch (error) {
    response.status(500).json({ error: 'Panel summary failed.', detail: error.message });
  }
});

app.post('/api/panel/checks/coherency', async (request, response) => {
  try {
    const { pico, studyType } = request.body || {};
    response.json({ check: await runCoherencyCheck({ pico, studyType }) });
  } catch (error) {
    response.status(500).json({ error: 'Coherency check failed.', detail: error.message });
  }
});

app.post('/api/panel/checks/feasibility/codes', async (request, response) => {
  try {
    const { outcome, studyType, pico } = request.body || {};
    response.json({ layer: await runCodeValidityCheck({ outcome, studyType, pico }) });
  } catch (error) {
    response.status(500).json({ error: 'Code validity check failed.', detail: error.message });
  }
});

app.post('/api/panel/checks/feasibility/rarity', async (request, response) => {
  try {
    const { pico } = request.body || {};
    response.json({ layer: await runRarityEstimate({ pico }) });
  } catch (error) {
    response.status(500).json({ error: 'Rarity estimate failed.', detail: error.message });
  }
});

app.post('/api/panel/checks/novelty', async (request, response) => {
  try {
    const { confidence, ...body } = request.body || {};
    const result = await adaptNoveltyCheck(body, { confidence: confidence || 'live' });
    response.json(result);
  } catch (error) {
    response.status(500).json({ error: 'Novelty check failed.', detail: error.message });
  }
});

app.post('/api/panel/checks/novelty/synthesize', async (request, response) => {
  try {
    const { confidence, filteredPapers, pmids, ...rest } = request.body || {};
    const raw = await refilterAndSynthesize({
      ...rest,
      pmids,
      filteredPapers
    });
    const result = adaptNoveltyFromRaw(raw, { confidence: confidence || 'live' });
    response.json(result);
  } catch (error) {
    if (error instanceof PaperCacheMissError) {
      response.status(400).json({
        error: error.message,
        missingPmids: error.missingPmids
      });
      return;
    }
    response.status(500).json({ error: 'Novelty synthesis failed.', detail: error.message });
  }
});

app.post('/api/panel/checks/specificity', async (request, response) => {
  try {
    const { pico, studyType } = request.body || {};
    response.json(await runSpecificityCheck({ pico, studyType }));
  } catch (error) {
    response.status(500).json({ error: 'Specificity check failed.', detail: error.message });
  }
});

app.post('/api/panel/checks/temporal-specificity', async (request, response) => {
  try {
    response.json(await runTemporalSpecificityCheck(request.body || {}));
  } catch (error) {
    response.status(500).json({ error: 'Temporal specificity check failed.', detail: error.message });
  }
});

app.post('/api/panel/checks/design-readiness', async (request, response) => {
  try {
    const { phase2State } = request.body || {};
    response.json({ check: computeDesignReadiness(phase2State) });
  } catch (error) {
    response.status(500).json({ error: 'Design readiness check failed.', detail: error.message });
  }
});

app.post('/api/panel/checks/rubric', async (request, response) => {
  try {
    const { proposalText, studyType, pico } = request.body || {};
    if (!String(proposalText || '').trim()) {
      response.status(400).json({ error: 'proposalText is required.' });
      return;
    }
    if (!studyType) {
      response.status(400).json({ error: 'studyType is required.' });
      return;
    }
    response.json(await adaptRubricCheck({ proposalText, studyType, pico }));
  } catch (error) {
    response.status(500).json({ error: 'Rubric check failed.', detail: error.message });
  }
});

app.post('/api/coresc/classify', async (request, response) => {
  try {
    const { proposalText } = request.body || {};
    if (!String(proposalText || '').trim()) {
      response.status(400).json({ error: 'proposalText is required.' });
      return;
    }
    response.json(await classifyCoreSC({ proposalText }));
  } catch (error) {
    response.status(500).json({ error: 'CoreSC classification failed.', detail: error.message });
  }
});

app.post('/api/rubric/grade', async (request, response) => {
  try {
    const { proposalText, studyType, pico } = request.body || {};
    if (!String(proposalText || '').trim()) {
      response.status(400).json({ error: 'proposalText is required.' });
      return;
    }
    if (!studyType) {
      response.status(400).json({ error: 'studyType is required.' });
      return;
    }
    response.json(await gradeProposal({ proposalText, studyType, pico: pico || {} }));
  } catch (error) {
    response.status(500).json({ error: 'Rubric grading failed.', detail: error.message });
  }
});

app.post('/api/diagram/generate', async (request, response) => {
  try {
    response.json(generateDiagram(request.body || {}));
  } catch (error) {
    response.status(500).json({ error: 'Diagram generation failed.', detail: error.message });
  }
});

app.post('/api/agent/start', async (request, response) => {
  try {
    const payload = request.body || {};
    if (!String(payload.topic || '').trim()) {
      response.status(400).json({ error: 'Topic is required.' });
      return;
    }
    response.json(await startAgentSession(payload));
  } catch (error) {
    response.status(500).json({ error: 'Agent start failed.', detail: error.message });
  }
});

app.post('/api/agent/answer', async (request, response) => {
  try {
    const payload = request.body || {};
    if (!String(payload.answer || '').trim()) {
      response.status(400).json({ error: 'Answer is required.' });
      return;
    }
    response.json(await answerAgentQuestion(payload));
  } catch (error) {
    response.status(500).json({ error: 'Answer integration failed.', detail: error.message });
  }
});

app.post('/api/proposal', async (request, response) => {
  try {
    const payload = request.body || {};
    if (!String(payload.topic || '').trim()) {
      response.status(400).json({ error: 'Topic is required.' });
      return;
    }
    response.json(await generateProposal(payload));
  } catch (error) {
    response.status(500).json({ error: 'Proposal generation failed.', detail: error.message });
  }
});

app.post('/api/export/pdf', async (request, response) => {
  try {
    const payload = request.body || {};
    const latex = String(payload.proposalLatex || '').trim();
    if (!latex) {
      response.status(400).json({ error: 'proposalLatex is required.' });
      return;
    }
    const title = String(payload.title || 'proposal').trim();
    const pdf = await proposalLatexToPdf(latex, title);
    response.setHeader('Content-Type', 'application/pdf');
    response.setHeader('Content-Disposition', 'attachment; filename="proposal.pdf"');
    response.send(pdf);
  } catch (error) {
    response.status(500).json({ error: 'PDF export failed.', detail: error.message });
  }
});

app.listen(port, () => {
  console.log(`Proposal API listening on http://127.0.0.1:${port}`);
});
