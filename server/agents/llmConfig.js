function clean(value) {
  return String(value || '').trim();
}

export const PROVIDERS = {
  gemini: { label: 'Google Gemini', protocol: 'gemini' },
  deepseek: { label: 'DeepSeek', protocol: 'openai-compatible' }
};

export const ALLOWED_LLM_MODELS = [
  { id: 'gemini-2.5-flash', label: 'Gemini 2.5 Flash', provider: 'gemini' },
  { id: 'gemini-3-flash-preview', label: 'Gemini 3 Flash', provider: 'gemini' },
  { id: 'deepseek-v4-flash', label: 'DeepSeek V4 Flash', provider: 'deepseek' },
  { id: 'deepseek-v4-pro', label: 'DeepSeek V4 Pro', provider: 'deepseek' },
  { id: 'deepseek-chat', label: 'DeepSeek Chat', provider: 'deepseek' }
];

const ALLOWED_MODEL_IDS = new Set(ALLOWED_LLM_MODELS.map((m) => m.id));
const MODEL_BY_ID = new Map(ALLOWED_LLM_MODELS.map((m) => [m.id, m]));

const runtime = {
  disconnected: false,
  modelOverride: null,
  lastError: null
};

export const LLM_UNABLE_TO_CONNECT =
  'Unable to connect to the AI provider. Using local fallback for generation.';

const ALLOWED_MODELS_HINT = ALLOWED_LLM_MODELS.map((m) => m.id).join(', ');

function providerPrefix(providerId) {
  return providerId.toUpperCase();
}

function normalizeOpenAiCompatibleUrl(apiUrl) {
  const url = clean(apiUrl);
  if (!url) return url;
  if (url.endsWith('/chat/completions') || url.endsWith('/completions')) {
    return url;
  }
  return `${url.replace(/\/$/, '')}/v1/chat/completions`;
}

export function getActiveProvider() {
  const provider = clean(process.env.LLM_PROVIDER).toLowerCase();
  if (provider && PROVIDERS[provider]) {
    return provider;
  }
  return 'gemini';
}

export function getProviderForModel(modelId) {
  const model = MODEL_BY_ID.get(clean(modelId));
  return model?.provider || getActiveProvider();
}

export function getProviderMeta(providerId) {
  return PROVIDERS[providerId];
}

export function getProviderCredentials(providerId) {
  const prefix = providerPrefix(providerId);
  let apiUrl = clean(process.env[`${prefix}_API_URL`]);
  let apiKey = clean(process.env[`${prefix}_API_KEY`]);
  let defaultModel = clean(process.env[`${prefix}_MODEL`]);

  if (providerId === 'gemini' && !apiUrl && !apiKey && !defaultModel) {
    apiUrl = clean(process.env.LLM_API_URL);
    apiKey = clean(process.env.LLM_API_KEY);
    defaultModel = clean(process.env.LLM_MODEL);
  }

  const meta = PROVIDERS[providerId];
  if (meta?.protocol === 'openai-compatible' && apiUrl) {
    apiUrl = normalizeOpenAiCompatibleUrl(apiUrl);
  }

  return { apiUrl, apiKey, defaultModel };
}

export function hasAnyProviderConfigured() {
  return Object.keys(PROVIDERS).some((providerId) => Boolean(getProviderCredentials(providerId).apiKey));
}

/** User-safe message — never assumes free tier, billing, or quota details. */
export function summarizeLlmError(message) {
  if (!message) return null;
  const text = String(message).trim();
  return userFacingLlmError(text);
}

function userFacingLlmError(text) {
  if (
    /is not supported|Unsupported model|No .*API_KEY|No .*MODEL|disconnected|not configured/i.test(text)
  ) {
    if (text.length > 240) return `${text.slice(0, 237)}…`;
    return text;
  }
  return LLM_UNABLE_TO_CONNECT;
}

export function setLastLlmError(message) {
  runtime.lastError = message ? String(message).trim() : null;
}

export function clearLastLlmError() {
  runtime.lastError = null;
}

export function getProviderFromEnv() {
  const cfg = getEffectiveConfig();
  return cfg.protocol;
}

export function getEffectiveConfig() {
  const activeProvider = getActiveProvider();
  const activeCreds = getProviderCredentials(activeProvider);
  const model =
    runtime.modelOverride ||
    activeCreds.defaultModel ||
    ALLOWED_LLM_MODELS.find((entry) => entry.provider === activeProvider)?.id ||
    '';

  const providerId = model ? getProviderForModel(model) : activeProvider;
  const creds = getProviderCredentials(providerId);
  const meta = PROVIDERS[providerId] || PROVIDERS.gemini;

  return {
    providerId,
    provider: meta.protocol,
    providerLabel: meta.label,
    apiKey: creds.apiKey,
    apiUrl: creds.apiUrl,
    model,
    disconnected: runtime.disconnected
  };
}

export function hasEffectiveLLM() {
  const { apiKey, model, disconnected } = getEffectiveConfig();
  return Boolean(apiKey && model && isAllowedModel(model) && !disconnected);
}

export function isAllowedModel(model) {
  return ALLOWED_MODEL_IDS.has(clean(model));
}

export function getAvailableModels() {
  return ALLOWED_LLM_MODELS;
}

export function getProvidersOverview() {
  const cfg = getEffectiveConfig();
  const globallyDisconnected = runtime.disconnected;

  return Object.keys(PROVIDERS).map((providerId) => {
    const creds = getProviderCredentials(providerId);
    const configured = Boolean(creds.apiKey);
    const connected = configured && !globallyDisconnected;
    const models = ALLOWED_LLM_MODELS.filter((m) => m.provider === providerId).map((m) => ({
      id: m.id,
      label: m.label,
      selected: cfg.model === m.id,
      configured
    }));

    return {
      id: providerId,
      label: PROVIDERS[providerId].label,
      configured,
      connected,
      active: cfg.providerId === providerId,
      models
    };
  });
}

export function getLlmStatus() {
  const cfg = getEffectiveConfig();
  const hasEnvKey = Boolean(cfg.apiKey);
  const modelAllowed = !cfg.model || isAllowedModel(cfg.model);

  let connectionStatus = 'local-fallback';
  if (runtime.disconnected) {
    connectionStatus = 'disconnected';
  } else if (hasEnvKey && cfg.model && modelAllowed && !runtime.lastError) {
    connectionStatus = 'connected';
  } else if (hasEnvKey && (!cfg.model || !modelAllowed)) {
    connectionStatus = 'misconfigured';
  }

  return {
    provider: cfg.provider,
    providerId: cfg.providerId,
    providerLabel: cfg.providerLabel,
    model: cfg.model || null,
    modelAllowed,
    connectionStatus,
    mode: hasEffectiveLLM() && modelAllowed ? 'api-ready' : 'local-fallback',
    availableModels: getAvailableModels(),
    providers: getProvidersOverview(),
    configuredInEnv: hasAnyProviderConfigured(),
    apiUrl: cfg.apiUrl || null,
    lastError: summarizeLlmError(
      runtime.lastError ||
        (cfg.model && !modelAllowed
          ? `Model "${cfg.model}" is not supported. Choose one of: ${ALLOWED_MODELS_HINT}.`
          : null)
    )
  };
}

export function setLlmModel(model) {
  const next = clean(model);
  if (!next) throw new Error('Model is required.');
  if (!isAllowedModel(next)) {
    throw new Error(`Unsupported model. Choose one of: ${ALLOWED_MODELS_HINT}.`);
  }
  runtime.modelOverride = next;
  runtime.disconnected = false;
  clearLastLlmError();
  return getLlmStatus();
}

export function disconnectLlm() {
  runtime.disconnected = true;
  clearLastLlmError();
  return getLlmStatus();
}

export function connectLlm() {
  if (!hasAnyProviderConfigured()) {
    throw new Error(
      'No provider API key configured. Set GEMINI_API_KEY or DEEPSEEK_API_KEY in .env and restart.'
    );
  }
  const cfg = getEffectiveConfig();
  if (!cfg.model) {
    throw new Error('No model configured. Select a model or set GEMINI_MODEL / DEEPSEEK_MODEL in .env.');
  }
  if (!cfg.apiKey) {
    const prefix = providerPrefix(cfg.providerId);
    throw new Error(`No ${prefix}_API_KEY configured for the selected model's provider.`);
  }
  runtime.disconnected = false;
  clearLastLlmError();
  return getLlmStatus();
}

export async function testLlmConnection() {
  if (!hasEffectiveLLM()) {
    const status = getLlmStatus();
    const message =
      status.connectionStatus === 'disconnected'
        ? 'LLM is disconnected. Click Connect to enable live AI.'
        : 'LLM is not configured. Set GEMINI_API_KEY or DEEPSEEK_API_KEY and a model in .env.';
    setLastLlmError(message);
    return { ...getLlmStatus(), testOk: false };
  }

  try {
    const { callLLM } = await import('./llmClient.js');
    const result = await callLLM({
      system: 'You verify API connectivity. Respond with JSON only: {"ok":true}',
      user: 'Reply with {"ok":true} to confirm the connection works.',
      responseFormat: 'json',
      maxTokens: 64,
      temperature: 0
    });
    if (!result?.ok) {
      throw new Error('LLM connection test returned an unexpected response.');
    }
    clearLastLlmError();
    return { ...getLlmStatus(), testOk: true };
  } catch (error) {
    setLastLlmError(error?.message || 'LLM connection test failed.');
    return { ...getLlmStatus(), testOk: false };
  }
}
