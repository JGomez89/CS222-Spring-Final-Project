/**
 * Proposal pipeline — 6-pass reason→render.
 *
 * Passes:
 *   0 — Distill: evidence ledger from abstracts
 *   1 — Argument: CAG (Claim-Argument Graph)
 *   2 — Spine: section outline
 *   3 — Write: section prose (parallelized)
 *   4 — Verify: rubric criterion check
 *   5 — Refine: targeted edits
 *
 * Exports:
 *   prepare(input)              → { corpusId, ledger, proposedDesignSpec, autoFailPreview }
 *   runGeneration(...)          → async generator of NDJSON events
 *   autoFailGate(designSpec)    → { pass, blockers, ambers }
 */

import { randomUUID } from 'node:crypto';
import { callLLM } from '../llmClient.js';
import { corpusCache } from '../../services/corpusCache.js';
import { fetchAbstractsForPmids } from '../noveltyAgent.js';
import {
  PASS_MODELS,
  PASS_NAMES,
  SECTION_ORDER,
  makeDefaultDesignSpec,
  AUTOFAIL_CRITERIA
} from './types.js';
import {
  PASS0_SYSTEM, buildPass0User,
  PASS1_SYSTEM, buildPass1User,
  PASS2_SYSTEM, buildPass2User,
  PASS3_SYSTEM, buildPass3User,
  PASS4_SYSTEM, buildPass4User,
  PASS5_SYSTEM, buildPass5User
} from './prompts.js';

// ---------------------------------------------------------------------------
// LLM WRAPPERS — throw on null, yield error event from runGeneration
// ---------------------------------------------------------------------------

async function llmJSON(systemPrompt, userPrompt, passIndex) {
  const model = PASS_MODELS[passIndex];
  const result = await callLLM({
    system: systemPrompt,
    user: userPrompt,
    responseFormat: 'json',
    maxTokens: 8000,
    temperature: 0.2,
    ...(model ? { model } : {})
  });
  if (result === null || result === undefined) {
    throw new Error(`Pass ${passIndex} LLM returned null`);
  }
  return result;
}

async function llmText(systemPrompt, userPrompt, passIndex) {
  const model = PASS_MODELS[passIndex];
  const result = await callLLM({
    system: systemPrompt,
    user: userPrompt,
    responseFormat: 'text',
    maxTokens: 4000,
    temperature: 0.3,
    ...(model ? { model } : {})
  });
  if (result === null || result === undefined) {
    throw new Error(`Pass ${passIndex} LLM returned null`);
  }
  return result;
}

// ---------------------------------------------------------------------------
// AUTO-FAIL GATE — client-mirrored logic (server re-runs on generate)
// ---------------------------------------------------------------------------

export function autoFailGate(designSpec) {
  const blockers = [];
  const ambers = [];

  for (const criterion of Object.values(AUTOFAIL_CRITERIA)) {
    if (criterion.check(designSpec)) {
      if (criterion.severity === 'blocker') {
        blockers.push(criterion);
      } else {
        ambers.push(criterion);
      }
    }
  }

  return {
    pass: blockers.length === 0,
    blockers,
    ambers
  };
}

// ---------------------------------------------------------------------------
// PREPARE — distill corpus, propose design spec
// ---------------------------------------------------------------------------

export async function prepare(input) {
  const corpusId = randomUUID();

  // Resolve abstracts: prefer in-memory, fall back to EFetch
  let abstracts = input.abstracts || [];
  if (!abstracts.length && input.supportingPmids?.length) {
    try {
      const papers = await fetchAbstractsForPmids(input.supportingPmids);
      abstracts = papers.map(p => ({
        pmid: p.pmid,
        title: p.title || '',
        abstract: p.abstract || '',
        year: p.year,
        url: p.url || `https://pubmed.ncbi.nlm.nih.gov/${p.pmid}/`
      }));
    } catch (err) {
      console.warn('[pipeline] fetchAbstractsForPmids failed:', err.message);
    }
  }

  // Pass 0 — Distill
  let ledger = [];
  try {
    const pass0Result = await llmJSON(PASS0_SYSTEM, buildPass0User({ ...input, abstracts }), 0);
    ledger = pass0Result?.ledger || [];
  } catch (err) {
    console.warn('[pipeline] Pass 0 failed:', err.message);
  }

  // Propose design spec based on PICO
  const proposedDesignSpec = makeDefaultDesignSpec();
  proposedDesignSpec.indexEvent = _inferIndexEvent(input.pico);
  proposedDesignSpec.comparator.definition = _inferComparatorDefinition(input.pico);
  proposedDesignSpec.cohortCriteria.inclusion = _inferInclusion(input.pico);

  // Auto-fail preview against proposed spec
  const autoFailPreview = autoFailGate(proposedDesignSpec);

  // Cache corpus for generate call
  corpusCache.set(corpusId, { ledger, input: { ...input, abstracts } });

  return {
    corpusId,
    ledger,
    proposedDesignSpec,
    autoFailPreview
  };
}

function _inferComparatorDefinition(pico) {
  const intervention = String(pico?.intervention || pico?.exposure || '').trim();
  const population = String(pico?.population || '').trim();
  if (!intervention) return '';
  const isDiagnosis = /diagnosis|disorder|disease|condition|syndrome/i.test(intervention);
  if (isDiagnosis) {
    const base = population ? `patients without ${intervention} diagnosis` : `patients without the diagnosis`;
    return `${base} but with a recent healthcare encounter`;
  }
  return `Patients not using ${intervention}`;
}

function _inferIndexEvent(pico) {
  const intervention = String(pico?.intervention || pico?.exposure || '').trim();
  if (!intervention) return '';
  const isDiagnosis = /diagnosis|disorder|disease|condition|syndrome/i.test(intervention);
  return isDiagnosis
    ? `First recorded diagnosis of ${intervention}`
    : `First dispensing or administration of ${intervention}`;
}

function _inferInclusion(pico) {
  const population = String(pico?.population || '').trim();
  if (!population) return [];
  return [population];
}

// ---------------------------------------------------------------------------
// RUN GENERATION — async generator of NDJSON events
// ---------------------------------------------------------------------------

export async function* runGeneration({
  corpusId,
  input: inputOverride,
  confirmedDesignSpec,
  includeBroaderImpacts = true
}) {
  // Re-run auto-fail gate server-side — cannot be laundered by client
  const gate = autoFailGate(confirmedDesignSpec);
  if (!gate.pass) {
    yield {
      type: 'autofail',
      halted: true,
      blockers: gate.blockers.map(b => ({ id: b.id, label: b.label, message: b.message, routeTo: b.routeTo })),
      ambers: gate.ambers.map(a => ({ id: a.id, label: a.label, message: a.message }))
    };
    return;
  }

  // Emit amber flags but continue
  if (gate.ambers.length) {
    yield {
      type: 'autofail',
      halted: false,
      blockers: [],
      ambers: gate.ambers.map(a => ({ id: a.id, label: a.label, message: a.message }))
    };
  }

  // Resolve corpus
  let cached = corpusCache.get(corpusId);
  let input = inputOverride;
  let ledger = [];

  if (cached) {
    ledger = cached.ledger || [];
    if (!input) input = cached.input;
  }

  if (!input) {
    yield { type: 'error', message: 'Input not provided and corpus cache miss.' };
    return;
  }

  // Inject confirmed design spec into input for writing
  const enrichedInput = { ...input, confirmedDesignSpec };

  // Emit ledger summary
  if (ledger.length) {
    yield { type: 'ledger', ledger, corpusId };
  }

  // ---------------------------------------------------------------------------
  // Pass 1 — Argument (CAG)
  // ---------------------------------------------------------------------------
  yield { type: 'pass-start', pass: 1, name: PASS_NAMES[1] };
  let cag = null;
  try {
    const pass1Result = await llmJSON(PASS1_SYSTEM, buildPass1User(enrichedInput, ledger), 1);
    cag = pass1Result?.cag || null;
    if (cag) yield { type: 'cag', cag };
  } catch (err) {
    console.warn('[pipeline] Pass 1 failed:', err.message);
    yield { type: 'pass-error', pass: 1, message: err.message };
  }

  // ---------------------------------------------------------------------------
  // Pass 2 — Spine
  // ---------------------------------------------------------------------------
  yield { type: 'pass-start', pass: 2, name: PASS_NAMES[2] };
  let spine = {};
  try {
    const pass2Result = await llmJSON(PASS2_SYSTEM, buildPass2User(enrichedInput, cag, ledger), 2);
    spine = pass2Result?.spine || {};
    yield { type: 'spine', spine };
  } catch (err) {
    console.warn('[pipeline] Pass 2 failed:', err.message);
    yield { type: 'pass-error', pass: 2, message: err.message };
    // Build minimal spine from section order
    for (const s of SECTION_ORDER) spine[s] = '';
  }

  // ---------------------------------------------------------------------------
  // Pass 3 — Write sections (sequential to keep streaming coherent)
  // ---------------------------------------------------------------------------
  yield { type: 'pass-start', pass: 3, name: PASS_NAMES[3] };
  const sections = {};

  for (const sectionName of SECTION_ORDER) {
    if (!includeBroaderImpacts && sectionName === 'Broader Impacts') {
      sections[sectionName] = '## Broader Impacts\n\n*(omitted)*\n';
      continue;
    }
    const sectionClaim = spine[sectionName] || '';
    try {
      const sectionText = await llmText(
        PASS3_SYSTEM,
        buildPass3User(sectionName, sectionClaim, enrichedInput, cag, ledger),
        3
      );
      sections[sectionName] = sectionText;
      yield { type: 'section-done', section: sectionName, text: sectionText };
    } catch (err) {
      console.warn(`[pipeline] Pass 3 section "${sectionName}" failed:`, err.message);
      sections[sectionName] = `## ${sectionName}\n\n*(Generation failed for this section.)*\n`;
      yield { type: 'section-done', section: sectionName, text: sections[sectionName] };
    }
  }

  // Assemble full draft in spine order
  let assembledProposal = SECTION_ORDER.map(s => sections[s] || '').join('\n\n');

  // ---------------------------------------------------------------------------
  // Pass 4 — Verify
  // ---------------------------------------------------------------------------
  yield { type: 'pass-start', pass: 4, name: PASS_NAMES[4] };
  let verifyResult = { verified: true, issues: [], passedCriteria: [], suggestions: [] };
  try {
    const pass4Result = await llmJSON(PASS4_SYSTEM, buildPass4User(assembledProposal, confirmedDesignSpec), 4);
    verifyResult = pass4Result || verifyResult;
    yield { type: 'verify', ...verifyResult };
  } catch (err) {
    console.warn('[pipeline] Pass 4 failed:', err.message);
  }

  // ---------------------------------------------------------------------------
  // Pass 5 — Refine: section-level patches (one call per affected section)
  // ---------------------------------------------------------------------------
  yield { type: 'pass-start', pass: 5, name: PASS_NAMES[5] };
  const issuesForRefine = (verifyResult.issues || []).filter(i => i.severity !== 'blocker');
  const suggestionsForRefine = verifyResult.suggestions || [];

  if (issuesForRefine.length > 0 || suggestionsForRefine.length > 0) {
    // Map criterion IDs to section names using Pass 4's criterion → section knowledge
    const CRITERION_TO_SECTION = {
      C18: 'Methods — Comparator & Index Event',
      C20: 'Methods — Comparator & Index Event',
      C13: 'Human Subjects',
      TTE2: 'Methods — Comparator & Index Event',
      TTE3: 'Methods — Cohort Definition',
      TTE4: 'Methods — Comparator & Index Event',
      TTE5: 'Methods — Cohort Definition',
      TTE7: 'Methods — Outcomes & Statistics',
      TTE8: 'Methods — Outcomes & Statistics',
      TTE10: 'Methods — Outcomes & Statistics'
    };

    // Group issues by section
    const issuesBySection = {};
    for (const issue of issuesForRefine) {
      const sectionName = CRITERION_TO_SECTION[issue.criterion] || 'Methods — Study Design';
      if (!issuesBySection[sectionName]) issuesBySection[sectionName] = [];
      issuesBySection[sectionName].push(issue);
    }

    // Add suggestions to Significance section as a catch-all
    if (suggestionsForRefine.length > 0) {
      const sig = 'Significance & Motivation';
      if (!issuesBySection[sig]) issuesBySection[sig] = [];
      // Suggestions are strings, not issue objects — wrap them
      issuesBySection[sig].push(...suggestionsForRefine.map(s => ({ criterion: 'suggestion', note: s })));
    }

    const allEdits = [];
    for (const [sectionName, sectionIssues] of Object.entries(issuesBySection)) {
      const sectionText = sections[sectionName] || '';
      if (!sectionText) continue;
      try {
        const pass5Result = await llmJSON(
          PASS5_SYSTEM,
          buildPass5User(sectionName, sectionText, sectionIssues, confirmedDesignSpec, []),
          5
        );
        if (pass5Result?.sectionText) {
          sections[sectionName] = pass5Result.sectionText;
          allEdits.push(...(pass5Result.edits || []).map(e => ({ ...e, section: sectionName })));
        }
      } catch (err) {
        console.warn(`[pipeline] Pass 5 section "${sectionName}" failed:`, err.message);
      }
    }

    // Re-assemble from patched sections
    if (allEdits.length > 0) {
      assembledProposal = SECTION_ORDER.map(s => sections[s] || '').join('\n\n');
      yield {
        type: 'refine',
        edits: allEdits,
        proposalText: assembledProposal
      };
    }
  }

  // Build structural rubric placeholder
  const structuralRubric = {
    passedCriteria: verifyResult.passedCriteria || [],
    issues: verifyResult.issues || [],
    suggestions: verifyResult.suggestions || []
  };

  yield {
    type: 'done',
    proposalText: assembledProposal,
    sections,
    structuralRubric,
    autofail: { blockers: gate.blockers, ambers: gate.ambers }
  };
}
