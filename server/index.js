import 'dotenv/config';
import cors from 'cors';
import express from 'express';
import { extractIdea } from './agents/ideaAgent.js';
import { extractKeywords } from './agents/keywordExtractor.js';
import {
  researchNovelty,
  refilterAndSynthesize,
  synthesizeNovelty,
  PaperCacheMissError
} from './agents/noveltyAgent.js';
import { prepare as prepareProposal, runGeneration } from './agents/proposal/pipeline.js';
import { runIntelReasoning } from './agents/proposal/intelReasoningAgent.js';
// classifyCoreSC is used internally by gradeProposal() in rubricAgent.js; no public route needed.
import { gradeProposal } from './agents/rubricAgent.js';
import { planRevisions, applyRevision } from './agents/revisionAgent.js';
import {
  hasEffectiveLLM,
  getLlmStatus,
  setLlmModel,
  connectLlm,
  disconnectLlm,
  testLlmConnection
} from './agents/llmConfig.js';

const app = express();
const port = Number(process.env.PORT || 8787);

app.use(cors({ origin: process.env.CORS_ORIGIN || true }));
app.use(express.json({ limit: '2mb' }));

function writeNdjson(response, payload) {
  response.write(`${JSON.stringify(payload)}\n`);
}

function startNdjsonStream(response) {
  response.setHeader('Content-Type', 'application/x-ndjson; charset=utf-8');
  response.setHeader('Cache-Control', 'no-cache');
  response.setHeader('Connection', 'keep-alive');
  response.flushHeaders?.();
}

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

app.post('/api/idea/extract', async (request, response) => {
  try {
    const { ideaInput } = request.body || {};
    if (!String(ideaInput || '').trim()) {
      response.status(400).json({ error: 'ideaInput is required.' });
      return;
    }
    response.json(await extractIdea({ ideaInput }));
  } catch (error) {
    response.status(500).json({
      error: 'Idea extraction failed.',
      detail: error instanceof Error ? error.message : String(error)
    });
  }
});

app.post('/api/keywords/extract', async (request, response) => {
  try {
    const { pico, therapeuticArea, secondaryTherapeuticArea } = request.body || {};
    const population = String(pico?.population || '').trim();
    const intervention = String(pico?.intervention || pico?.exposure || '').trim();
    if (!population || !intervention) {
      response.status(400).json({
        error: 'pico.population and pico.intervention are required.'
      });
      return;
    }
    const extracted = await extractKeywords({
      picoSeed: pico,
      therapeuticArea,
      secondaryTherapeuticArea
    });
    response.json(extracted);
  } catch (error) {
    response.status(500).json({
      error: 'Keyword extraction failed.',
      detail: error instanceof Error ? error.message : String(error)
    });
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
    response.status(500).json({
      error: 'Novelty research failed.',
      detail: error instanceof Error ? error.message : String(error)
    });
  }
});

app.post('/api/novelty/research/stream', async (request, response) => {
  startNdjsonStream(response);
  const onActivity = (entry) => writeNdjson(response, { type: 'log', ...entry });

  try {
    const body = request.body || {};
    const result = await researchNovelty({ ...body, onActivity });
    if (result.llmFallback) {
      writeNdjson(response, {
        type: 'result',
        data: {
          researchRunId: result.researchRunId,
          retrievedPapers: result.retrievedPapers,
          filteredPapers: result.filteredPapers,
          retrieval: result.retrieval,
          llmFallback: true
        }
      });
    } else {
      writeNdjson(response, {
        type: 'result',
        data: {
          researchRunId: result.researchRunId,
          retrievedPapers: result.retrievedPapers,
          filteredPapers: result.filteredPapers,
          retrieval: result.retrieval
        }
      });
    }
    response.end();
  } catch (error) {
    writeNdjson(response, {
      type: 'error',
      message: error instanceof Error ? error.message : String(error)
    });
    response.end();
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
    response.status(500).json({
      error: 'Novelty synthesis failed.',
      detail: error instanceof Error ? error.message : String(error)
    });
  }
});

app.post('/api/novelty/synthesize/stream', async (request, response) => {
  startNdjsonStream(response);
  const onActivity = (entry) => writeNdjson(response, { type: 'log', ...entry });

  try {
    const body = request.body || {};
    const { filteredPapers, pmids, retrievalMeta, ...rest } = body;
    const preLLMSaturationFlag =
      retrievalMeta?.retrievalStats?.preLLMSaturationFlag ?? false;

    const result = await synthesizeNovelty({
      ...rest,
      filteredPapers,
      retrievalMeta: retrievalMeta || {},
      preLLMSaturationFlag,
      onActivity
    });
    writeNdjson(response, { type: 'result', data: result });
    response.end();
  } catch (error) {
    if (error instanceof PaperCacheMissError) {
      writeNdjson(response, {
        type: 'error',
        message: error.message,
        missingPmids: error.missingPmids
      });
      response.end();
      return;
    }
    writeNdjson(response, {
      type: 'error',
      message: error instanceof Error ? error.message : String(error)
    });
    response.end();
  }
});

app.post('/api/proposal/intel-reasoning', async (request, response) => {
  try {
    const { pico, proposedDesignSpec, ledger } = request.body || {};
    if (!proposedDesignSpec) {
      response.status(400).json({ error: 'proposedDesignSpec is required.' });
      return;
    }
    const enriched = await runIntelReasoning({
      pico: pico || {},
      proposedDesignSpec,
      ledger: ledger || []
    });
    response.json({ enrichedDesignSpec: enriched });
  } catch (error) {
    response.status(500).json({
      error: 'Intel reasoning failed.',
      detail: error instanceof Error ? error.message : String(error)
    });
  }
});

app.post('/api/proposal/prepare', async (request, response) => {
  try {
    const { input } = request.body || {};
    if (!input) {
      response.status(400).json({ error: 'input is required.' });
      return;
    }
    const result = await prepareProposal(input);
    response.json(result);
  } catch (error) {
    response.status(500).json({
      error: 'Proposal prepare failed.',
      detail: error instanceof Error ? error.message : String(error)
    });
  }
});

app.post('/api/proposal/generate', async (request, response) => {
  const { corpusId, input, confirmedDesignSpec, includeBroaderImpacts } = request.body || {};
  if (!confirmedDesignSpec) {
    response.status(400).json({ error: 'confirmedDesignSpec is required.' });
    return;
  }
  if (!confirmedDesignSpec.confirmed) {
    response.status(400).json({ error: 'confirmedDesignSpec.confirmed must be true.' });
    return;
  }

  startNdjsonStream(response);
  try {
    const generator = runGeneration({
      corpusId,
      input,
      confirmedDesignSpec,
      includeBroaderImpacts: includeBroaderImpacts !== false
    });
    for await (const event of generator) {
      writeNdjson(response, event);
    }
    response.end();
  } catch (error) {
    writeNdjson(response, {
      type: 'error',
      message: error instanceof Error ? error.message : String(error)
    });
    response.end();
  }
});

// POST /api/coresc/classify removed: CoreSC classification runs internally
// inside gradeProposal() in rubricAgent.js and is not needed as a public endpoint.

app.post('/api/rubric/grade', async (request, response) => {
  try {
    const { proposalText, studyType, pico, domainNarrative, keywords } = request.body || {};
    if (!String(proposalText || '').trim()) {
      response.status(400).json({ error: 'proposalText is required.' });
      return;
    }
    if (!studyType) {
      response.status(400).json({ error: 'studyType is required.' });
      return;
    }
    response.json(
      await gradeProposal({
        proposalText,
        studyType,
        pico: pico || {},
        domainNarrative: domainNarrative || null,
        keywords: keywords || null
      })
    );
  } catch (error) {
    response.status(500).json({
      error: 'Rubric grading failed.',
      detail: error instanceof Error ? error.message : String(error)
    });
  }
});

app.post('/api/revision/plan', async (request, response) => {
  try {
    const body = request.body || {};
    response.json(await planRevisions(body));
  } catch (error) {
    response.status(500).json({
      error: 'Revision planning failed.',
      detail: error instanceof Error ? error.message : String(error)
    });
  }
});

app.post('/api/revision/apply', async (request, response) => {
  try {
    const body = request.body || {};
    response.json(await applyRevision(body));
  } catch (error) {
    response.status(500).json({
      error: 'Revision apply failed.',
      detail: error instanceof Error ? error.message : String(error)
    });
  }
});

app.listen(port, () => {
  console.log(`Proposal API listening on http://127.0.0.1:${port}`);
});
