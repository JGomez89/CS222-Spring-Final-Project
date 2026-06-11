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
} from '../llmConfig.js';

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

  return data?.choices?.[0]?.message?.content || '';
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
    const content =
      provider === 'gemini'
        ? await callGemini({ system, user, responseFormat, maxTokens, temperature, model, apiKey, apiUrl })
        : await callOpenAiCompatible({ system, user, responseFormat, maxTokens, temperature, model, apiKey, apiUrl });

    clearLastLlmError();

    if (responseFormat === 'json') {
      try {
        return JSON.parse(content);
      } catch {
        const match = content.match(/\{[\s\S]*\}/);
        if (match) return JSON.parse(match[0]);
        throw new Error('LLM returned invalid JSON.');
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
