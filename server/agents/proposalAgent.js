/**
 * ARCHIVED — superseded by server/agents/proposal/pipeline.js
 * Kept for reference only. Not imported anywhere after Phase 3 cutover.
 */
import { callLLM } from './llmClient.js';

const PROPOSAL_SYSTEM_PROMPT = `You are a medical research proposal writer for TriNetX-based target trial emulation studies.
Write a complete research proposal in Markdown format suitable for a GRFP-style application.

When keywords are provided, weave them naturally throughout the proposal:
- Background: use clinical keywords to establish disease burden and prior evidence
- Methods: use methodological keywords to describe design (new-user, PSM, etc.)
- Approach: use mechanistic keywords to explain why the intervention works
Target: each major clinical keyword appears 2–4 times across the proposal (not just the title).
Avoid jamming keywords unnaturally; they should support narrative flow.

Include these sections with ## headings:
- Significance & Motivation
- Novelty Statement
- Research Question & Hypothesis
- Methods — Study Design
- Methods — Cohort Definition
- Methods — Comparator & Index Event
- Methods — Outcomes & Statistics
- Measurability & Limitations
- Broader Impacts
- Human Subjects
- Timeline & Planned Artifacts
- References

Write substantive proposal text. Include Palchuk MB et al. JAMIA Open 2023 and DNHSR #30442 where appropriate.
Do not fabricate cohort size estimates. Return only the markdown document, no JSON wrapper.`;

function buildFallbackMarkdown({ pico, gapStatement }) {
  const { population, intervention, comparator, outcome } = pico || {};
  return `## Significance & Motivation

This study addresses an important clinical question in ${population || 'the target population'}. Real-world evidence from TriNetX can inform treatment decisions where randomized trials are impractical.

## Novelty Statement

${gapStatement || 'Gap statement pending novelty review.'}

## Research Question & Hypothesis

Among ${population || 'the study population'}, does ${intervention || 'the intervention'} compared with ${comparator || 'the comparator'} improve ${outcome || 'the outcome'}?

## Methods — Study Design

We will conduct a target trial emulation study using TriNetX Compare Outcomes with time-to-event analysis.

## Methods — Cohort Definition

Exposed cohort: ${intervention || 'intervention group'}. Comparator cohort: ${comparator || 'comparator group'}.

## Methods — Comparator & Index Event

Index event: treatment initiation. Active comparator design preferred.

## Methods — Outcomes & Statistics

Primary outcome: ${outcome || 'clinical outcome'}. Cox proportional hazards regression.

## Measurability & Limitations

Primary variables expected in structured EHR fields. Residual confounding acknowledged.

## Broader Impacts

Findings may inform clinical guidelines for diverse patient populations in TriNetX.

## Human Subjects

De-identified data via TriNetX under UCR IRB determination DNHSR #30442.

## Timeline & Planned Artifacts

Months 1–2: cohort definition. Months 3–4: analysis. Month 5: manuscript.

## References

Palchuk MB et al. An inadvertent real-world test of federated EHR research using TriNetX. JAMIA Open. 2023.
`;
}

export async function generateProposal({
  pico,
  gapStatement,
  supportingPmids,
  studyType,
  therapeuticArea,
  keywords = null
}) {
  const payload = {
    pico,
    gapStatement: gapStatement || '',
    supportingPmids: supportingPmids || [],
    studyType: studyType || 'tte',
    therapeuticArea: therapeuticArea || { primary: '', secondary: '' },
    ...(keywords && {
      keywords: {
        clinical: keywords.clinical || [],
        methodological: keywords.methodological || [],
        mechanistic: keywords.mechanistic || [],
        userGenerated: keywords.userGenerated || []
      }
    })
  };

  try {
    const markdown = await callLLM({
      system: PROPOSAL_SYSTEM_PROMPT,
      user: JSON.stringify(payload, null, 2),
      responseFormat: 'text',
      maxTokens: 8000
    });

    if (String(markdown || '').trim()) {
      return { proposalText: String(markdown).trim() };
    }
  } catch {
    /* fallback */
  }

  return { proposalText: buildFallbackMarkdown(payload) };
}
