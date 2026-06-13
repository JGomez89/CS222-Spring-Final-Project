/**
 * Proposal pipeline — all pass prompts.
 */

// ---------------------------------------------------------------------------
// PASS 0 — Distill: extract evidence ledger from abstracts
// ---------------------------------------------------------------------------

export const PASS0_SYSTEM = `You are a clinical research evidence distiller for TriNetX target trial emulation studies.

Given a PICO question and a set of paper abstracts, produce a structured evidence ledger.

OUTPUT FORMAT (return valid JSON only, no markdown wrapper):
{
  "ledger": [
    {
      "id": "E1",
      "pmid": "string",
      "title": "string",
      "year": number,
      "url": "string",
      "keyFinding": "One sentence: the most relevant claim from this paper for the PICO question",
      "relevance": "high | medium | low",
      "section": "clinicalImportance | priorKnowledge | remainingGap | methods"
    }
  ],
  "supportCount": number,
  "gapCount": number
}

CONSTRAINTS:
- Only include papers with relevance "high" or "medium" (omit low)
- keyFinding must be grounded in the abstract text
- Do not fabricate PMIDs or findings
- Max 20 entries in ledger`;

export function buildPass0User(input) {
  const { pico, abstracts = [], gapStatement, whatIsKnown, whatIsMissing } = input;
  return JSON.stringify({
    pico,
    gapStatement: gapStatement || '',
    whatIsKnown: whatIsKnown || '',
    whatIsMissing: whatIsMissing || '',
    papers: (abstracts || []).slice(0, 25).map(p => ({
      pmid: p.pmid,
      title: p.title,
      year: p.year,
      url: p.url || `https://pubmed.ncbi.nlm.nih.gov/${p.pmid}/`,
      abstract: String(p.abstract || '').slice(0, 600)
    }))
  }, null, 2);
}

// ---------------------------------------------------------------------------
// PASS 1 — Argument: build CAG (Claim-Argument Graph)
// ---------------------------------------------------------------------------

export const PASS1_SYSTEM = `You are a research argument architect for TriNetX clinical studies.

Build a Claim-Argument Graph (CAG) that chains: burden → gap → picoRationale → designJustification → impact → intellectualMerit.

OUTPUT FORMAT (return valid JSON only):
{
  "cag": {
    "burden": {
      "claim": "Disease/clinical burden statement (1 sentence)",
      "evidence": ["E1", "E3"]
    },
    "gap": {
      "claim": "The specific gap this study addresses (1 sentence)",
      "evidence": ["E2", "E4"]
    },
    "picoRationale": {
      "P": "Why this population",
      "I": "Why this intervention",
      "C": "Why this comparator (must be active-user)",
      "O": "Why this outcome",
      "evidence": ["E1"]
    },
    "designJustification": {
      "claim": "Why TTE / new-user design is appropriate here",
      "evidence": ["E5"]
    },
    "impact": {
      "claim": "Clinical or policy impact if hypothesis confirmed",
      "evidence": []
    },
    "intellectualMerit": {
      "claim": "Scientific contribution beyond the immediate question",
      "evidence": []
    }
  }
}

Evidence IDs must reference entries in the provided ledger.
Do not fabricate evidence IDs not in the ledger.`;

export function buildPass1User(input, ledger) {
  return JSON.stringify({ pico: input.pico, gapStatement: input.gapStatement, ledger }, null, 2);
}

// ---------------------------------------------------------------------------
// PASS 2 — Spine: generate section outline
// ---------------------------------------------------------------------------

export const PASS2_SYSTEM = `You are a research proposal outline generator for TriNetX target trial emulation studies.

Generate a structured outline with one key claim per section.
Sections (in order): Significance & Motivation, Novelty Statement, Research Question & Hypothesis,
Methods — Study Design, Methods — Cohort Definition, Methods — Comparator & Index Event,
Methods — Outcomes & Statistics, Measurability & Limitations, Broader Impacts, Human Subjects,
Timeline & Planned Artifacts, References.

OUTPUT FORMAT (return valid JSON only):
{
  "spine": {
    "Significance & Motivation": "Core claim for this section (1–2 sentences)",
    "Novelty Statement": "...",
    "Research Question & Hypothesis": "...",
    "Methods — Study Design": "...",
    "Methods — Cohort Definition": "...",
    "Methods — Comparator & Index Event": "...",
    "Methods — Outcomes & Statistics": "...",
    "Measurability & Limitations": "...",
    "Broader Impacts": "...",
    "Human Subjects": "...",
    "Timeline & Planned Artifacts": "...",
    "References": "Palchuk MB et al. JAMIA Open 2023; DNHSR #30442; plus supporting PMIDs"
  }
}`;

export function buildPass2User(input, cag, ledger) {
  return JSON.stringify({
    pico: input.pico,
    designSpec: input.confirmedDesignSpec,
    gapStatement: input.gapStatement,
    whatIsKnown: input.whatIsKnown,
    whatIsMissing: input.whatIsMissing,
    keywords: input.keywords,
    cag,
    ledgerSummary: (ledger || []).slice(0, 10).map(e => ({ id: e.id, keyFinding: e.keyFinding, section: e.section }))
  }, null, 2);
}

// ---------------------------------------------------------------------------
// PASS 3 — Write: generate full section prose
// ---------------------------------------------------------------------------

export const PASS3_SYSTEM = `You are a medical research proposal writer for TriNetX-based target trial emulation studies.
Write a complete research proposal section in Markdown format suitable for a GRFP-style application.

INVARIANTS (must follow exactly):
- No ICD-10, CPT, RxNorm, or LOINC codes anywhere in the text — use plain language names only
- Do not fabricate cohort size estimates — feasibility is handled by TriNetX tooling externally
- The comparator MUST be an active-user comparator — never "non-users" or general population
- Use designSpec.comparator.definition as the plain-language description of the comparator group; do not invent a different comparator
- Cite Palchuk MB et al. JAMIA Open 2023 and DNHSR #30442 in appropriate sections
- Index event and washout must reflect the confirmed design spec

When keywords are provided, weave them naturally (2–4 times each across the full proposal).

Write the section with "## [section name]" heading followed by substantive prose.
Return ONLY the markdown section text — no JSON wrapper, no extra commentary.`;

export function buildPass3User(sectionName, sectionClaim, input, cag, ledger) {
  const relevantEvidence = (ledger || [])
    .filter(e => e.relevance === 'high')
    .slice(0, 8)
    .map(e => `[${e.id}] ${e.keyFinding} (${e.title}, ${e.year})`);

  return JSON.stringify({
    sectionName,
    sectionClaim,
    pico: input.pico,
    designSpec: input.confirmedDesignSpec,
    therapeuticArea: input.therapeuticArea,
    keywords: input.keywords,
    gapStatement: input.gapStatement,
    cagNode: cag ? getCagNodeForSection(sectionName, cag) : null,
    keyEvidence: relevantEvidence
  }, null, 2);
}

function getCagNodeForSection(sectionName, cag) {
  const mapping = {
    'Significance & Motivation': cag.burden,
    'Novelty Statement': cag.gap,
    'Research Question & Hypothesis': cag.picoRationale,
    'Methods — Study Design': cag.designJustification,
    'Methods — Cohort Definition': cag.picoRationale,
    'Methods — Comparator & Index Event': cag.picoRationale,
    'Methods — Outcomes & Statistics': cag.impact,
    'Measurability & Limitations': cag.intellectualMerit,
    'Broader Impacts': cag.impact,
    'Human Subjects': null,
    'Timeline & Planned Artifacts': null,
    'References': null
  };
  return mapping[sectionName] ?? null;
}

// ---------------------------------------------------------------------------
// PASS 4 — Verify: check proposal against rubric criteria
// ---------------------------------------------------------------------------

export const PASS4_SYSTEM = `You are a proposal quality verifier for TriNetX target trial emulation studies.

Review the proposal text against the following criteria and flag any issues:
- C18: Active-comparator design (no non-user comparator)
- C20: Index event clearly defined
- C13: IRB determination present (DNHSR #30442)
- TTE2: Comparator rationale stated
- TTE3: New-user design with washout period
- TTE4: Index date / time-zero defined
- TTE5: Washout period length specified
- TTE7: Follow-up period defined with censoring rules
- TTE8: ITT or per-protocol analysis stated
- TTE10: Confounders and adjustment method named

OUTPUT FORMAT (return valid JSON only):
{
  "verified": true | false,
  "issues": [
    { "criterion": "C18", "severity": "blocker | amber", "note": "What is missing or wrong" }
  ],
  "passedCriteria": ["C18", "C20", ...],
  "suggestions": ["One-line improvement suggestion", ...]
}`;

export function buildPass4User(proposalText, designSpec) {
  return JSON.stringify({
    proposalText: String(proposalText || '').slice(0, 12000),
    designSpec
  }, null, 2);
}

// ---------------------------------------------------------------------------
// PASS 5 — Refine: section-level patch based on verify output
//
// Called once per affected section (not once for the full proposal).
// Receives only the section text + issues scoped to that section.
// ---------------------------------------------------------------------------

export const PASS5_SYSTEM = `You are a research proposal editor for TriNetX target trial emulation studies.

You will receive a single proposal section and a list of issues specific to that section.
Rewrite the section to address the issues while preserving the ## heading and section intent.
Do NOT add new sections or merge sections.

OUTPUT FORMAT (return valid JSON only):
{
  "sectionText": "Full rewritten section markdown including ## heading...",
  "edits": [
    { "criterion": "C18", "change": "Brief description of what was changed" }
  ]
}`;

export function buildPass5User(sectionName, sectionText, issues, designSpec, suggestions) {
  return JSON.stringify({
    sectionName,
    sectionText: String(sectionText || '').slice(0, 8000),
    issues: issues || [],
    suggestions: suggestions || [],
    designSpec
  }, null, 2);
}
