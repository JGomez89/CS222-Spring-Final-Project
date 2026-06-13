export async function getJson(url) {
  const response = await fetch(url);
  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.detail || data.error || 'Request failed.');
  }

  return data;
}

export async function postJson(url, body) {
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  });
  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.detail || data.error || 'Request failed.');
  }

  return data;
}

/**
 * POST that streams newline-delimited JSON events: { type: 'log' | 'result' | 'error', ... }
 */
export async function postNdjsonStream(url, body, onEvent) {
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  });

  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    throw new Error(data.detail || data.error || 'Request failed.');
  }

  const reader = response.body?.getReader();
  if (!reader) {
    throw new Error('Streaming not supported by this browser.');
  }

  const decoder = new TextDecoder();
  let buffer = '';
  let result = null;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split('\n');
    buffer = lines.pop() || '';

    for (const line of lines) {
      if (!line.trim()) continue;
      const event = JSON.parse(line);
      if (event.type === 'log') {
        onEvent?.(event);
      } else if (event.type === 'result') {
        result = event.data;
      } else if (event.type === 'error') {
        throw new Error(event.message || 'Stream failed.');
      }
    }
  }

  if (buffer.trim()) {
    const event = JSON.parse(buffer);
    if (event.type === 'log') onEvent?.(event);
    else if (event.type === 'result') result = event.data;
    else if (event.type === 'error') throw new Error(event.message || 'Stream failed.');
  }

  if (result === null) {
    throw new Error('Stream ended without a result.');
  }

  return result;
}

export function extractIdea(ideaInput) {
  return postJson('/api/idea/extract', { ideaInput });
}

export function extractKeywords(body) {
  return postJson('/api/keywords/extract', body);
}

export function researchNovelty(body) {
  return postJson('/api/novelty/research', body);
}

export function researchNoveltyStream(body, onLog) {
  return postNdjsonStream('/api/novelty/research/stream', body, onLog);
}

export function synthesizeNovelty(body) {
  return postJson('/api/novelty/synthesize', body);
}

export function synthesizeNoveltyStream(body, onLog) {
  return postNdjsonStream('/api/novelty/synthesize/stream', body, onLog);
}

export function prepareProposal(input) {
  return postJson('/api/proposal/prepare', { input });
}

/**
 * Stream NDJSON events from POST /api/proposal/generate.
 * Terminates on { type: 'done' } or throws on { type: 'error' }.
 * Unlike postNdjsonStream, there is no required 'result' wrapper event.
 */
export async function generateProposalStream(body, onEvent) {
  const response = await fetch('/api/proposal/generate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  });

  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    throw new Error(data.detail || data.error || 'Request failed.');
  }

  const reader = response.body?.getReader();
  if (!reader) throw new Error('Streaming not supported by this browser.');

  const decoder = new TextDecoder();
  let buffer = '';
  let finalEvent = null;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split('\n');
    buffer = lines.pop() || '';

    for (const line of lines) {
      if (!line.trim()) continue;
      const event = JSON.parse(line);
      if (event.type === 'error') throw new Error(event.message || 'Stream failed.');
      onEvent?.(event);
      if (event.type === 'done') { finalEvent = event; }
    }
  }

  if (buffer.trim()) {
    const event = JSON.parse(buffer);
    if (event.type === 'error') throw new Error(event.message || 'Stream failed.');
    onEvent?.(event);
    if (event.type === 'done') finalEvent = event;
  }

  return finalEvent;
}

export function generateProposal(body) {
  return postJson('/api/proposal/generate', body);
}

/**
 * POST /api/proposal/intel-reasoning
 * Enriches the proposed design spec using anchor papers from the evidence ledger.
 * Returns { enrichedDesignSpec }.
 */
export function runIntelReasoning({ pico, proposedDesignSpec, ledger }) {
  return postJson('/api/proposal/intel-reasoning', { pico, proposedDesignSpec, ledger });
}

export function gradeProposal(body) {
  return postJson('/api/rubric/grade', body);
}

export function planRevisions(body) {
  return postJson('/api/revision/plan', body);
}

export function applyRevision(body) {
  return postJson('/api/revision/apply', body);
}

export function getLlmStatus() {
  return getJson('/api/llm/status');
}

export function setLlmModel(model) {
  return postJson('/api/llm/model', { model });
}

export function connectLlm() {
  return postJson('/api/llm/connect', {});
}

export function disconnectLlm() {
  return postJson('/api/llm/disconnect', {});
}

export function testLlmConnection() {
  return postJson('/api/llm/test', {});
}
