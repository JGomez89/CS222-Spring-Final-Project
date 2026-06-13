/**
 * intelReasoningAgent — enriches the proposed design spec using anchor papers.
 *
 * Given:
 *   - pico          { population, intervention, comparator, outcome }
 *   - proposedSpec  the LLM-generated design spec from the prepare step
 *   - ledger        array of evidence entries from the novelty/prepare pipeline
 *
 * Selects 1-2 "anchor papers" (highest relevance from the ledger), then asks the
 * LLM to reason through each design spec field using those papers as grounding.
 * Fields that cannot be grounded in anchor paper evidence are kept from proposedSpec.
 *
 * Returns: enriched designSpec (same shape as makeDefaultDesignSpec())
 */

import { callLLM } from '../llmClient.js';
import { makeDefaultDesignSpec } from './types.js';

// ---------------------------------------------------------------------------
// Anchor paper selection
// ---------------------------------------------------------------------------

/**
 * Pick the 1-2 most relevant papers from the ledger to use as anchors.
 * Relevance is encoded as 'high' > 'medium' > 'low'; ties broken by ledger order.
 */
function selectAnchorPapers(ledger = []) {
  if (!Array.isArray(ledger) || ledger.length === 0) return [];

  const ranked = [...ledger].sort((a, b) => {
    const score = { high: 3, medium: 2, low: 1 };
    return (score[b.relevance] || 0) - (score[a.relevance] || 0);
  });

  // Prefer papers that have methods detail
  const withMethods = ranked.filter(e =>
    e.keyFinding && (
      /washout|follow.?up|comparator|matched|cohort|hazard|cox|incidence|ITT|per.protocol/i
        .test(e.keyFinding)
    )
  );

  const pool = withMethods.length >= 1 ? withMethods : ranked;
  return pool.slice(0, 2);
}

// ---------------------------------------------------------------------------
// Prompt builders
// ---------------------------------------------------------------------------

const SYSTEM = `You are a clinical research design expert specializing in target trial emulation (TTE) and real-world evidence studies using electronic health records.

Your task: reason through each field of a proposed study design spec, using anchor papers from the evidence ledger as grounding where possible.

RULES:
1. Anchor paper evidence takes priority over the proposed spec where there is a direct match.
2. If an anchor paper explicitly defines a value (e.g., 12-month washout, PSM with 1:1 matching), adopt it and note the source.
3. If no anchor paper supports a field, keep the proposed spec value unchanged.
4. NEVER fabricate patient counts, effect sizes, or feasibility estimates.
5. Comparator type must remain 'active-user' unless the anchor paper used an active comparator with a clearly different drug class.
6. Index event must always be specific (first dispensing/diagnosis of X), never generic.
7. All output must be valid JSON matching the design spec schema exactly.`;

function buildUser(pico, proposedSpec, anchorPapers) {
  const anchorText = anchorPapers.length === 0
    ? 'No anchor papers available — reason from PICO and best TTE practices.'
    : anchorPapers.map((p, i) =>
        `Anchor Paper ${i + 1}: "${p.title || p.id}"\n` +
        `  PMID: ${p.pmid || p.id || 'unknown'}\n` +
        `  Key finding: ${p.keyFinding || 'not available'}\n` +
        `  Relevance: ${p.relevance || 'unknown'}`
      ).join('\n\n');

  return `## PICO
Population: ${pico.population || ''}
Intervention/Exposure: ${pico.intervention || pico.exposure || ''}
Comparator: ${pico.comparator || ''}
Outcome: ${pico.outcome || ''}

## Current Proposed Design Spec
${JSON.stringify(proposedSpec, null, 2)}

## Anchor Papers
${anchorText}

## Task
Reason through each design spec field below. For each field, decide whether to keep the proposed value or update it based on anchor paper evidence. Return a JSON object with the COMPLETE enriched design spec.

Fields to reason through:
- indexEvent: What is the specific clinical event that defines time zero? (First dispensing/administration or first recorded diagnosis)
- comparator.type: Should remain 'active-user' unless anchor paper justifies otherwise
- comparator.definition: Plain-language description of the comparator group
- washoutMonths: Washout period in months. Anchor paper value preferred.
- newUser.lookbackMonths: Lookback window to identify new users
- newUser.prevalentExcluded: Should prevalent users be excluded? (almost always true for TTE)
- followUp.startsAt: When does follow-up begin? (e.g., "index date")
- followUp.maxDurationMonths: Maximum follow-up duration. Anchor paper value preferred.
- followUp.censoring: Array of censoring events. Include at minimum: treatment discontinuation, death, end of data.
- analyticApproach: 'ITT', 'per-protocol', or 'both'
- cohortCriteria.inclusion: Array of plain-language inclusion criteria (no ICD/CPT codes)
- cohortCriteria.exclusion: Array of plain-language exclusion criteria (no ICD/CPT codes)
- confounders: Array of confounders to adjust for. Anchor paper list preferred.
- adjustmentMethod: 'PSM', 'IPTW', or 'regression'. Anchor paper method preferred.
- irbDetermination: Keep existing value unless clearly wrong

Return ONLY a valid JSON object — no explanation, no markdown, no code fences.
The object must match the design spec schema exactly (same keys as the proposed spec above).`;
}

// ---------------------------------------------------------------------------
// Fallback — return proposed spec unchanged if LLM unavailable
// ---------------------------------------------------------------------------

function mergeWithDefaults(proposed) {
  const defaults = makeDefaultDesignSpec();
  return {
    ...defaults,
    ...proposed,
    comparator: { ...defaults.comparator, ...(proposed?.comparator || {}) },
    newUser: { ...defaults.newUser, ...(proposed?.newUser || {}) },
    followUp: { ...defaults.followUp, ...(proposed?.followUp || {}) },
    cohortCriteria: { ...defaults.cohortCriteria, ...(proposed?.cohortCriteria || {}) }
  };
}

// ---------------------------------------------------------------------------
// Main export
// ---------------------------------------------------------------------------

/**
 * @param {{ pico: object, proposedDesignSpec: object, ledger: object[] }} options
 * @returns {Promise<object>} enriched designSpec
 */
export async function runIntelReasoning({ pico, proposedDesignSpec, ledger = [] }) {
  const anchorPapers = selectAnchorPapers(ledger);

  // Build a clean proposed spec with defaults filled in
  const cleanProposed = mergeWithDefaults(proposedDesignSpec || {});

  let enriched = null;

  try {
    const result = await callLLM({
      system: SYSTEM,
      user: buildUser(pico || {}, cleanProposed, anchorPapers),
      responseFormat: 'json',
      maxTokens: 2000,
      temperature: 0.2
    });

    if (result && typeof result === 'object' && !Array.isArray(result)) {
      // Merge result back with defaults to fill any missing keys the LLM dropped
      enriched = mergeWithDefaults(result);

      // Invariant: feasibilityN must always be null (no fabricated estimates)
      enriched.feasibilityN = null;

      // Invariant: confirmed must be false — caller sets it before generate
      delete enriched.confirmed;
    }
  } catch (err) {
    console.error('[intelReasoningAgent] LLM call failed:', err.message);
  }

  // Fallback to cleaned proposed spec if LLM failed or returned invalid output
  return enriched ?? cleanProposed;
}
