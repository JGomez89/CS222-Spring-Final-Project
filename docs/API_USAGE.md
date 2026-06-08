# API Usage

## Local Fallback

The app runs without any external key. In that mode the server returns fallback clarifying questions, performs simple answer integration, and generates a template-based proposal, compliance matrix, and evaluation report.

## External API

Copy `.env.example` to `.env` and set provider-prefixed credentials:

```bash
# Active provider: gemini | deepseek
LLM_PROVIDER=gemini

# Gemini
GEMINI_API_URL=https://generativelanguage.googleapis.com/v1beta
GEMINI_API_KEY=your_gemini_key_here
GEMINI_MODEL=gemini-2.5-flash

# DeepSeek
DEEPSEEK_API_URL=https://api.deepseek.com/v1/chat/completions
DEEPSEEK_API_KEY=your_deepseek_key_here
DEEPSEEK_MODEL=deepseek-v4-flash
```

Allowed models:

- `gemini-2.5-flash`
- `gemini-3-flash-preview`
- `deepseek-v4-flash`
- `deepseek-v4-pro`
- `deepseek-chat`

You can also switch models in the app sidebar under **AI provider**. Selecting a model automatically uses that provider's API key and URL.

API keys stay on the server and are not sent to the browser.

## API Endpoints

- `POST /api/agent/start`: rough topic in, project state and questions out.
- `POST /api/agent/answer`: current state plus student answer in, updated state and next questions out.
- `POST /api/proposal`: refined state in, `proposalLatex` and review artifacts out.
- `POST /api/export/pdf`: `proposalLatex` in, compiled `proposal.pdf` out.

## Logged Data

Each response includes a `transcript` object with:

- structured prompt payload
- raw model response or fallback note
