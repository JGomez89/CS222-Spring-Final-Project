function clean(value) {
  return String(value || '').trim();
}

function getProvider() {
  const provider = clean(process.env.LLM_PROVIDER).toLowerCase();
  const url = clean(process.env.LLM_API_URL).toLowerCase();
  if (provider === 'gemini' || url.includes('generativelanguage.googleapis.com')) {
    return 'gemini';
  }
  return 'openai-compatible';
}

async function callGemini({ system, user, responseFormat, maxTokens, temperature }) {
  const model = clean(process.env.LLM_MODEL);
  if (!model) throw new Error('LLM_MODEL is required when LLM_API_KEY is configured.');

  const baseUrl = clean(process.env.LLM_API_URL) || 'https://generativelanguage.googleapis.com/v1beta';
  const endpoint = `${baseUrl.replace(/\/$/, '')}/models/${encodeURIComponent(model)}:generateContent`;
  const response = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-goog-api-key': process.env.LLM_API_KEY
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

  const content = data?.candidates?.[0]?.content?.parts
    ?.map((part) => part.text)
    .filter(Boolean)
    .join('\n');

  if (!content) throw new Error('Gemini API returned no text content.');
  return content;
}

async function callOpenAiCompatible({ system, user, responseFormat, maxTokens, temperature }) {
  const model = clean(process.env.LLM_MODEL);
  if (!model) throw new Error('LLM_MODEL is required when LLM_API_KEY is configured.');

  const response = await fetch(process.env.LLM_API_URL, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${process.env.LLM_API_KEY}`,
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
  temperature = 0.3
}) {
  if (!process.env.LLM_API_KEY) {
    return null;
  }

  const content =
    getProvider() === 'gemini'
      ? await callGemini({ system, user, responseFormat, maxTokens, temperature })
      : await callOpenAiCompatible({ system, user, responseFormat, maxTokens, temperature });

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
}

export function hasLLM() {
  return Boolean(process.env.LLM_API_KEY && process.env.LLM_MODEL);
}
