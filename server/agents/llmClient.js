import {
  getEffectiveConfig,
  getProviderCredentials,
  getProviderForModel,
  getProviderMeta,
  getProviderFromEnv,
  hasEffectiveLLM,
  isAllowedModel,
  clearLastLlmError,
  setLastLlmError
} from './llmConfig.js';

function clean(value) {
  return String(value || '').trim();
}

async function callGemini({ system, user, responseFormat, maxTokens, temperature, model, apiKey, apiUrl }) {
  const baseUrl = apiUrl || 'https://generativelanguage.googleapis.com/v1beta';
  const endpoint = `${baseUrl.replace(/\/$/, '')}/models/${encodeURIComponent(model)}:generateContent`;
  const response = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-goog-api-key': apiKey
    },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: system }] },
      contents: [{ role: 'user', parts: [{ text: user }] }],
      generationConfig: {
        temperature: temperature ?? 0.3,
        maxOutputTokens: maxTokens ?? 4000,
        ...(responseFormat === 'json' ? { responseMimeType: 'application/json' } : {})
      }
    })
  });

  const data = await response.json();
  if (!response.ok) {
    throw new Error(data?.error?.message || `Gemini API returned ${response.status}`);
  }

  const candidate = data?.candidates?.[0];
  const content = candidate?.content?.parts
    ?.map((part) => part.text)
    .filter(Boolean)
    .join('\n');

  if (!content) {
    const reason = candidate?.finishReason || data?.promptFeedback?.blockReason;
    throw new Error(
      reason ? `Gemini API returned no text content (${reason}).` : 'Gemini API returned no text content.'
    );
  }
  return content;
}

async function callOpenAiCompatible({ system, user, responseFormat, maxTokens, temperature, model, apiKey, apiUrl }) {
  const response = await fetch(apiUrl, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      model,
      temperature: temperature ?? 0.3,
      max_tokens: maxTokens ?? 4000,
      messages: [
        { role: 'system', content: system },
        { role: 'user', content: user }
      ],
      ...(responseFormat === 'json' ? { response_format: { type: 'json_object' } } : {})
    })
  });

  const data = await response.json();
  if (!response.ok) {
    throw new Error(data?.error?.message || `API returned ${response.status}`);
  }

  const choice = data?.choices?.[0];
  return {
    content: choice?.message?.content || '',
    finishReason: choice?.finish_reason || null
  };
}

/** Strip trailing commas and close truncated JSON when the model hits output length. */
function repairJsonText(text) {
  let repaired = String(text || '').trim();
  repaired = repaired.replace(/,(\s*[}\]])/g, '$1');
  if (repaired.endsWith('}')) return repaired;

  // Close an unterminated string at EOF (common when max_tokens truncates mid-field).
  const quoteCount = (repaired.match(/(?<!\\)"/g) || []).length;
  if (quoteCount % 2 === 1) repaired += '"';

  const openBrackets = (repaired.match(/\[/g) || []).length;
  const closeBrackets = (repaired.match(/\]/g) || []).length;
  const openBraces = (repaired.match(/\{/g) || []).length;
  const closeBraces = (repaired.match(/\}/g) || []).length;

  repaired += ']'.repeat(Math.max(0, openBrackets - closeBrackets));
  repaired += '}'.repeat(Math.max(0, openBraces - closeBraces));
  return repaired;
}

export async function callLLM({
  system,
  user,
  responseFormat = 'text',
  maxTokens = 4000,
  temperature = 0.3,
  model: modelOverride = null
}) {
  let provider;
  let apiKey;
  let apiUrl;
  let model;

  if (modelOverride) {
    if (!isAllowedModel(modelOverride)) {
      throw new Error(`Model '${modelOverride}' is not in ALLOWED_LLM_MODELS`);
    }
    const providerId = getProviderForModel(modelOverride);
    const creds = getProviderCredentials(providerId);
    const meta = getProviderMeta(providerId);
    if (!creds.apiKey) {
      return null;
    }
    provider = meta.protocol;
    apiKey = creds.apiKey;
    apiUrl = creds.apiUrl;
    model = modelOverride;
  } else {
    if (!hasEffectiveLLM()) {
      return null;
    }
    ({ provider, apiKey, apiUrl, model } = getEffectiveConfig());
  }

  try {
    let content;
    let finishReason = null;
    if (provider === 'gemini') {
      content = await callGemini({ system, user, responseFormat, maxTokens, temperature, model, apiKey, apiUrl });
    } else {
      const openAiResult = await callOpenAiCompatible({
        system,
        user,
        responseFormat,
        maxTokens,
        temperature,
        model,
        apiKey,
        apiUrl
      });
      content = openAiResult.content;
      finishReason = openAiResult.finishReason;
    }

    clearLastLlmError();

    if (responseFormat === 'json') {
      try {
        return JSON.parse(content);
      } catch (firstErr) {
        const match = content.match(/\{[\s\S]*/);
        // #region agent log
        fetch('http://127.0.0.1:7755/ingest/0c5d1790-428f-49b1-985a-586adafd85fb',{method:'POST',headers:{'Content-Type':'application/json','X-Debug-Session-Id':'a96557'},body:JSON.stringify({sessionId:'a96557',location:'llmClient.js:json-parse',message:'JSON parse failed',data:{model,finishReason,contentLen:content?.length||0,firstErr:firstErr?.message,hasBraceMatch:!!match,snippetAroundErr:content?.slice(Math.max(0,(firstErr?.message?.match(/position (\d+)/)?.[1]|0)-80),Number(firstErr?.message?.match(/position (\d+)/)?.[1]||0)+80)},timestamp:Date.now(),hypothesisId:'H1-H2',runId:'post-fix'})}).catch(()=>{});
        // #endregion
        const candidates = [
          match?.[0],
          match?.[0] ? repairJsonText(match[0]) : null
        ].filter(Boolean);
        for (const candidate of candidates) {
          try {
            return JSON.parse(candidate);
          } catch {
            /* try next repair strategy */
          }
        }
        throw firstErr;
      }
    }

    return content;
  } catch (error) {
    const message = error?.message || 'LLM request failed.';
    setLastLlmError(message);
    throw error;
  }
}

export function hasLLM() {
  return hasEffectiveLLM();
}

export { getProviderFromEnv };
