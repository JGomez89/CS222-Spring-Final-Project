import { buildFallbackOptions, buildFallbackQuestion } from '../collaborativeFallback.js';
import { callLLM } from './llmClient.js';

const COLLABORATIVE_SYSTEM_PROMPT = `You are a TriNetX research proposal assistant guiding a student through a structured workflow.

Return strict JSON:
{
  "question": "one targeted question for the current section",
  "options": [
    { "id": "recommend", "label": "Recommend", "value": "concrete answer text", "recommended": true },
    { "id": "opt2", "label": "short label", "value": "concrete answer", "recommended": false },
    { "id": "opt3", "label": "short label", "value": "concrete answer", "recommended": false },
    { "id": "opt4", "label": "short label", "value": "concrete answer", "recommended": false }
  ],
  "sectionKey": "same as input sectionKey",
  "done": false
}

Rules:
- Always return exactly 4 options.
- The first option MUST have id "recommend", label "Recommend", and recommended: true.
- Options must be concrete, TriNetX-relevant, and distinct.
- Use EHR-coded endpoints and active comparators where applicable.
- Set done: true only when no further questions are needed for this section.`;

export async function askCollaborative({ stepId, sectionKey, sectionLabel, stateSnapshot }) {
  const state = stateSnapshot || {};

  if (process.env.LLM_API_KEY) {
    try {
      const result = await callLLM({
        system: COLLABORATIVE_SYSTEM_PROMPT,
        user: JSON.stringify({
          stepId,
          sectionKey,
          sectionLabel,
          studyType: state.studyType,
          rawIdea: state.rawIdea,
          pico: state.pico,
          gapStatement: state.gapStatement
        }),
        responseFormat: 'json',
        maxTokens: 1200
      });

      if (result?.options?.length === 4) {
        const options = result.options.map((opt, i) => ({
          ...opt,
          recommended: i === 0,
          label: i === 0 ? 'Recommend' : opt.label,
          id: i === 0 ? 'recommend' : opt.id || `opt${i + 1}`
        }));
        return {
          question: result.question || sectionLabel,
          options,
          sectionKey: result.sectionKey || sectionKey,
          done: Boolean(result.done)
        };
      }
    } catch {
      // fall through to deterministic fallback
    }
  }

  return {
    question: buildFallbackQuestion(stepId, { label: sectionLabel, key: sectionKey }),
    options: buildFallbackOptions(stepId, sectionKey, state),
    sectionKey,
    done: false
  };
}
