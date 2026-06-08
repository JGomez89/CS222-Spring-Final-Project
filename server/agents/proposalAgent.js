import { callLLM } from './llmClient.js';

const PROPOSAL_SYSTEM_PROMPT = `You assemble a TriNetX-based research proposal with GRFP framing.
Return strict JSON:
{
  "sections": {
    "significance": { "title": "Significance & Motivation", "content": "", "concerns": [{ "text": "", "type": "con" }] },
    "novelty": { "title": "Novelty Statement", "content": "", "concerns": [] },
    "researchQuestion": { "title": "Research Question & Hypothesis", "content": "", "concerns": [] },
    "studyDesign": { "title": "Methods — Study Design", "content": "", "concerns": [] },
    "cohortDefinition": { "title": "Methods — Cohort Definition", "content": "", "concerns": [] },
    "comparatorIndex": { "title": "Methods — Comparator & Index Event", "content": "", "concerns": [] },
    "psm": { "title": "Methods — Propensity Score Matching", "content": "", "concerns": [] },
    "outcomesStats": { "title": "Methods — Outcomes & Statistics", "content": "", "concerns": [] },
    "measurabilityLimitations": { "title": "Measurability & Limitations", "content": "", "concerns": [] },
    "broaderImpacts": { "title": "Broader Impacts", "content": "", "concerns": [] },
    "humanSubjects": { "title": "Human Subjects", "content": "", "concerns": [] },
    "timeline": { "title": "Timeline & Planned Artifacts", "content": "", "concerns": [] },
    "references": { "title": "References", "content": "", "concerns": [] }
  }
}
Write substantive proposal text. Include Palchuk MB et al. JAMIA Open 2023 and DNHSR #30442 in appropriate sections.
Do not fabricate cohort size estimates.`;

function buildLocalSections(payload) {
  const { pico, gapStatement, limitations, designTemplate, indexEvent, outcomes, cohortA, cohortB } =
    payload;

  return {
    significance: {
      title: 'Significance & Motivation',
      content: `This study addresses an important clinical question in ${pico.population || 'the target population'}. Real-world evidence from TriNetX (150M+ de-identified EHRs across 70 U.S. healthcare organizations) can inform treatment decisions where randomized trials are impractical.`,
      concerns: [{ text: 'Consider adding disease burden statistics from literature.', type: 'con' }]
    },
    novelty: {
      title: 'Novelty Statement',
      content: gapStatement || 'Gap statement pending novelty review.',
      concerns: []
    },
    researchQuestion: {
      title: 'Research Question & Hypothesis',
      content: `Among ${pico.population}, does ${pico.exposure} compared with ${pico.comparator} improve ${pico.outcome} over ${pico.timeframe}?`,
      concerns: []
    },
    studyDesign: {
      title: 'Methods — Study Design',
      content: `We will conduct a ${designTemplate?.trinetxFunction || 'Compare Outcomes'} study using target trial emulation principles with ${designTemplate?.defaultStatistic || 'time-to-event analysis'}.`,
      concerns: []
    },
    cohortDefinition: {
      title: 'Methods — Cohort Definition',
      content: `Cohort A (exposed): ${cohortA?.description || pico.exposure}. Cohort B (comparator): ${cohortB?.description || pico.comparator}. Inclusion and exclusion criteria follow new-user design requirements.`,
      concerns: []
    },
    comparatorIndex: {
      title: 'Methods — Comparator & Index Event',
      content: `Index event: ${indexEvent?.description || 'Treatment initiation'}. Time zero: ${indexEvent?.timeZero || 'Date of first qualifying code'}. Active comparator design preferred to reduce confounding by indication.`,
      concerns: [{ text: 'Washout period should be stated explicitly.', type: 'con' }]
    },
    psm: {
      title: 'Methods — Propensity Score Matching',
      content: designTemplate?.psmRequired
        ? 'Propensity score matching will balance measured confounders including demographics, comorbidities, and baseline medications.'
        : 'PSM not required for this study type.',
      concerns: []
    },
    outcomesStats: {
      title: 'Methods — Outcomes & Statistics',
      content: `Primary outcome: ${outcomes?.primary?.description || pico.outcome}. Statistical approach: ${payload.statisticalMeasure || designTemplate?.defaultStatistic || 'Cox proportional hazards'}.`,
      concerns: []
    },
    measurabilityLimitations: {
      title: 'Measurability & Limitations',
      content:
        limitations?.length > 0
          ? `Variables flagged as poorly captured: ${limitations.join('; ')}. These will be acknowledged as study limitations.`
          : 'All primary variables are expected to be well captured in structured EHR fields.',
      concerns: []
    },
    broaderImpacts: {
      title: 'Broader Impacts',
      content:
        'Findings may inform clinical guidelines and reduce uncertainty in treatment selection for diverse patient populations represented in TriNetX.',
      concerns: []
    },
    humanSubjects: {
      title: 'Human Subjects',
      content:
        'This study uses de-identified data via TriNetX under UCR IRB determination DNHSR #30442 (non-human subjects research).',
      concerns: []
    },
    timeline: {
      title: 'Timeline & Planned Artifacts',
      content:
        'Months 1-2: cohort definition and query validation. Months 3-4: analysis and sensitivity checks. Month 5: manuscript and proposal artifacts (Table 1, KM curve, cohort diagram).',
      concerns: []
    },
    references: {
      title: 'References',
      content:
        'Palchuk MB et al. An inadvertent real-world test of the impact of federated electronic health records research using the TriNetX network. JAMIA Open. 2023.',
      concerns: []
    }
  };
}

export async function generateProposal(payload) {
  let parsed = null;
  try {
    parsed = await callLLM({
      system: PROPOSAL_SYSTEM_PROMPT,
      user: JSON.stringify(payload, null, 2),
      responseFormat: 'json',
      maxTokens: 8000
    });
  } catch {
    parsed = null;
  }

  if (parsed?.sections) return parsed;
  return { sections: buildLocalSections(payload) };
}

const BACKGROUND_PROMPT = `Write the Significance & Motivation section (clinical burden, what is known, gap).
Return strict JSON: { "content": "", "concerns": [{ "text": "", "type": "warning|missing|suggestion" }] }`;

const METHODS_PROMPT = `Write plain-language methods for a TriNetX study. No ICD codes in text.
Return strict JSON: { "content": "", "concerns": [{ "text": "", "type": "warning|missing|suggestion" }] }`;

const IMPACT_PROMPT = `Write a broader impact paragraph for non-expert reviewers.
Return strict JSON: { "content": "" }`;

export async function generateBackground(payload) {
  try {
    const parsed = await callLLM({
      system: BACKGROUND_PROMPT,
      user: JSON.stringify(payload, null, 2),
      responseFormat: 'json'
    });
    if (parsed?.content) return parsed;
  } catch {
    /* fallback */
  }
  return {
    content: buildLocalSections(payload).significance.content,
    concerns: [{ text: 'Add disease burden statistics from literature.', type: 'suggestion' }]
  };
}

export async function generateMethods(payload) {
  try {
    const parsed = await callLLM({
      system: METHODS_PROMPT,
      user: JSON.stringify(payload, null, 2),
      responseFormat: 'json'
    });
    if (parsed?.content) return parsed;
  } catch {
    /* fallback */
  }
  const sections = buildLocalSections(payload);
  return {
    content: [
      sections.studyDesign.content,
      sections.cohortDefinition.content,
      sections.comparatorIndex.content,
      sections.psm.content,
      sections.outcomesStats.content
    ].join('\n\n'),
    concerns: [{ text: 'State washout period explicitly if new-user design.', type: 'warning' }]
  };
}

export async function generateBroaderImpact(payload) {
  try {
    const parsed = await callLLM({
      system: IMPACT_PROMPT,
      user: JSON.stringify(payload, null, 2),
      responseFormat: 'json'
    });
    if (parsed?.content) return parsed;
  } catch {
    /* fallback */
  }
  return { content: buildLocalSections(payload).broaderImpacts.content };
}
