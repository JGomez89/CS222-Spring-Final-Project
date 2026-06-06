import 'dotenv/config';
import cors from 'cors';
import express from 'express';
import { suggestCodes } from './agents/codeAgent.js';
import { assessMeasurability } from './agents/measurabilityAgent.js';
import { askCollaborative } from './agents/collaborativeAgent.js';
import { checkNovelty } from './agents/noveltyAgent.js';
import { extractPico } from './agents/picoAgent.js';
import { generatePivotVariants } from './agents/pivotAgent.js';
import { generateProposal as generateTriNetXProposal } from './agents/proposalAgent.js';
import { gradeProposal } from './agents/rubricAgent.js';
import { proposalLatexToPdf } from './pdfExport.js';
import {
  answerAgentQuestion,
  generateProposal,
  startAgentSession
} from './proposalGenerator.js';

const app = express();
const port = Number(process.env.PORT || 8787);

app.use(cors({ origin: process.env.CORS_ORIGIN || true }));
app.use(express.json({ limit: '2mb' }));

app.get('/api/health', (_request, response) => {
  response.json({
    ok: true,
    mode: process.env.LLM_API_KEY ? 'api-ready' : 'local-fallback'
  });
});

app.post('/api/collaborative/ask', async (request, response) => {
  try {
    const { stepId, sectionKey, sectionLabel, stateSnapshot } = request.body || {};
    if (!stepId || !sectionKey) {
      response.status(400).json({ error: 'stepId and sectionKey are required.' });
      return;
    }
    response.json(
      await askCollaborative({ stepId, sectionKey, sectionLabel, stateSnapshot: stateSnapshot || {} })
    );
  } catch (error) {
    response.status(500).json({
      error: 'Collaborative ask failed.',
      detail: error instanceof Error ? error.message : String(error)
    });
  }
});

app.post('/api/pico/extract', async (request, response) => {
  try {
    const { studyType, therapeuticArea, rawIdea } = request.body || {};
    if (!String(rawIdea || '').trim()) {
      response.status(400).json({ error: 'rawIdea is required.' });
      return;
    }
    response.json(await extractPico({ studyType, therapeuticArea, rawIdea }));
  } catch (error) {
    response.status(500).json({
      error: 'PICO extraction failed.',
      detail: error instanceof Error ? error.message : String(error)
    });
  }
});

app.post('/api/codes/suggest', async (request, response) => {
  try {
    response.json(await suggestCodes(request.body || {}));
  } catch (error) {
    response.status(500).json({
      error: 'Code suggestion failed.',
      detail: error instanceof Error ? error.message : String(error)
    });
  }
});

app.post('/api/novelty/check', async (request, response) => {
  try {
    response.json(await checkNovelty(request.body || {}));
  } catch (error) {
    response.status(500).json({
      error: 'Novelty check failed.',
      detail: error instanceof Error ? error.message : String(error)
    });
  }
});

app.post('/api/pivot/generate', async (request, response) => {
  try {
    response.json(await generatePivotVariants(request.body || {}));
  } catch (error) {
    response.status(500).json({
      error: 'Pivot generation failed.',
      detail: error instanceof Error ? error.message : String(error)
    });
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
    response.status(500).json({
      error: 'Measurability assessment failed.',
      detail: error instanceof Error ? error.message : String(error)
    });
  }
});

app.post('/api/proposal/generate', async (request, response) => {
  try {
    response.json(await generateTriNetXProposal(request.body || {}));
  } catch (error) {
    response.status(500).json({
      error: 'Proposal generation failed.',
      detail: error instanceof Error ? error.message : String(error)
    });
  }
});

app.post('/api/rubric/grade', async (request, response) => {
  try {
    const { proposal } = request.body || {};
    if (!proposal?.sections) {
      response.status(400).json({ error: 'proposal.sections is required.' });
      return;
    }
    response.json(await gradeProposal(request.body || {}));
  } catch (error) {
    response.status(500).json({
      error: 'Rubric grading failed.',
      detail: error instanceof Error ? error.message : String(error)
    });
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
    response.status(500).json({
      error: 'Agent start failed.',
      detail: error instanceof Error ? error.message : String(error)
    });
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
    response.status(500).json({
      error: 'Answer integration failed.',
      detail: error instanceof Error ? error.message : String(error)
    });
  }
});

app.post('/api/proposal', async (request, response) => {
  try {
    const payload = request.body || {};

    if (!String(payload.topic || '').trim()) {
      response.status(400).json({ error: 'Topic is required.' });
      return;
    }

    const result = await generateProposal(payload);
    response.json(result);
  } catch (error) {
    response.status(500).json({
      error: 'Proposal generation failed.',
      detail: error instanceof Error ? error.message : String(error)
    });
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
    response.status(500).json({
      error: 'PDF export failed.',
      detail: error instanceof Error ? error.message : String(error)
    });
  }
});

app.listen(port, () => {
  console.log(`Proposal API listening on http://127.0.0.1:${port}`);
});
