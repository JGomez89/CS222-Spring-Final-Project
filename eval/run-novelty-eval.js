/**
 * eval/run-novelty-eval.js
 *
 * Regression harness for the noveltyAgent pipeline.
 * Runs each case in pico-novelty-test-set.json against the live server.
 *
 * Usage:
 *   node eval/run-novelty-eval.js [--case S1] [--skip-synthesis] [--baseline]
 *
 *   --case <id>        Run only the specified case (e.g. S1, N2, EDGE)
 *   --skip-synthesis   Run retrieval only; skip synthesizeNovelty LLM call
 *   --baseline         Tag this run as "baseline" in the output filename
 *
 * Output:
 *   eval/results/[timestamp]-novelty-eval[-baseline].json
 *
 * Pass criteria (from test set pass_criteria):
 *   - All SATURATED cases return saturationFlag=true
 *   - All NOVEL cases return saturationFlag=false
 *   - SATURATED cases: tier1Count >= retrievalExpectations.tier1CountMin
 *   - SATURATED cases with landmark_pmids: ≥1 landmark PMID in filtered corpus
 *   - NOVEL cases: tier1Count >= 15 triggers a warning (potential false positive)
 *   - EDGE case: log only, no pass/fail assertion on saturationFlag
 */

import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join, resolve } from 'node:path';
import { argv } from 'node:process';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, '..');

// Dynamically import agents so the eval script can be run without a bundler.
// The server must have its deps installed (node_modules present in ROOT).
async function loadAgents() {
  // Ensure .env is loaded
  const dotenv = await import('dotenv');
  dotenv.config({ path: join(ROOT, '.env') });

  const { researchNovelty } = await import(join(ROOT, 'server/agents/noveltyAgent.js'));
  const { synthesizeNovelty } = await import(join(ROOT, 'server/agents/noveltyAgent.js'));
  return { researchNovelty, synthesizeNovelty };
}

// ---------------------------------------------------------------------------
// CLI args
// ---------------------------------------------------------------------------
const args = argv.slice(2);
const caseFilter = (() => {
  const idx = args.indexOf('--case');
  return idx !== -1 ? args[idx + 1] : null;
})();
const skipSynthesis = args.includes('--skip-synthesis');
const isBaseline = args.includes('--baseline');

// ---------------------------------------------------------------------------
// Test set
// ---------------------------------------------------------------------------
const testSetPath = join(__dirname, 'pico-novelty-test-set.json');
const testSet = JSON.parse(readFileSync(testSetPath, 'utf8'));
const cases = testSet.cases.filter((c) => !caseFilter || c.id === caseFilter);

if (!cases.length) {
  console.error(`No cases match filter: ${caseFilter}`);
  process.exit(1);
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------
function pass(msg) {
  console.log(`  \x1b[32m✓\x1b[0m ${msg}`);
}
function fail(msg) {
  console.log(`  \x1b[31m✗\x1b[0m ${msg}`);
}
function warn(msg) {
  console.log(`  \x1b[33m⚠\x1b[0m ${msg}`);
}
function info(msg) {
  console.log(`  \x1b[36mℹ\x1b[0m ${msg}`);
}

function countTier1(filteredPapers) {
  return filteredPapers.filter(
    (p) => (p.adjustedScore ?? p.heuristicScore ?? 0) >= 0.65
  ).length;
}

// ---------------------------------------------------------------------------
// Run
// ---------------------------------------------------------------------------
async function runCase(c, agents) {
  const { researchNovelty, synthesizeNovelty } = agents;
  const result = {
    id: c.id,
    classification: c.classification,
    passed: true,
    failures: [],
    warnings: [],
    retrievalStats: null,
    saturationFlag: null,
    tier1Count: null,
    landmarkPmidsFound: [],
    gapStatement: null,
    timestamp: new Date().toISOString()
  };

  console.log(`\n\x1b[1m[${c.id}]\x1b[0m ${c.classification.toUpperCase()} — ${c.description.slice(0, 90)}…`);

  // Step 1: Research (PubMed retrieval + filter)
  let research;
  try {
    research = await researchNovelty({
      pico: c.inputs.pico,
      keywords: c.inputs.keywords,
      studyType: c.inputs.studyType || 'tte',
      therapeuticArea: { primary: c.inputs.therapeuticArea },
      rawIdea: c.description
    });
  } catch (err) {
    result.passed = false;
    result.failures.push(`researchNovelty threw: ${err.message}`);
    fail(`researchNovelty failed: ${err.message}`);
    return result;
  }

  const filteredPapers = research.filteredPapers || [];
  const retrievalStats = research.retrieval?.retrievalStats || {};
  const tier1Count = countTier1(filteredPapers);
  const filteredPmids = new Set(filteredPapers.map((p) => String(p.pmid)));

  result.retrievalStats = retrievalStats;
  result.tier1Count = tier1Count;
  result.queriesUsed = research.retrieval?.queriesUsed || [];
  result.papersRetrieved = research.retrievedPapers?.length || 0;
  result.papersAfterFilter = filteredPapers.length;

  info(`Retrieved: ${result.papersRetrieved} papers → after filter: ${result.papersAfterFilter} → tier1: ${tier1Count}`);
  info(`preLLMSaturationFlag: ${retrievalStats.preLLMSaturationFlag ?? 'n/a'}`);
  info(`queriesAtCap: ${retrievalStats.queriesAtCap ?? '?'}/${(result.queriesUsed || []).length}`);

  // Retrieval assertions
  const exp = c.retrievalExpectations || {};

  if (c.classification === 'saturated') {
    if (typeof exp.tier1CountMin === 'number' && tier1Count < exp.tier1CountMin) {
      result.passed = false;
      result.failures.push(`tier1Count ${tier1Count} < floor ${exp.tier1CountMin}`);
      fail(`tier1Count ${tier1Count} below floor ${exp.tier1CountMin}`);
    } else {
      pass(`tier1Count ${tier1Count} >= floor ${exp.tier1CountMin ?? '(none)'}`);
    }

    // Landmark PMID coverage
    const landmarkPmids = c.landmark_pmids || [];
    if (landmarkPmids.length) {
      const found = landmarkPmids.filter((pmid) => filteredPmids.has(String(pmid)));
      result.landmarkPmidsFound = found;
      if (found.length === 0) {
        result.passed = false;
        result.failures.push(`No landmark PMIDs found in corpus (expected one of ${landmarkPmids.join(', ')})`);
        fail(`Landmark PMIDs missing from filtered corpus: ${landmarkPmids.join(', ')}`);
      } else {
        pass(`Landmark PMID(s) in corpus: ${found.join(', ')}`);
      }
    }
  }

  if (c.classification === 'novel') {
    if (typeof exp.tier1CountMax === 'number' && tier1Count >= 15) {
      result.warnings.push(`tier1Count ${tier1Count} >= 15 on a NOVEL case — possible false saturation signal`);
      warn(`tier1Count ${tier1Count} is high for a novel case (threshold for concern: 15)`);
    } else {
      pass(`tier1Count ${tier1Count} within expected range for novel case`);
    }
  }

  if (c.classification === 'borderline') {
    info('EDGE case — logging retrieval stats only, no pass/fail assertion on tier1');
  }

  // Step 2: Synthesis
  if (skipSynthesis) {
    info('Skipping synthesis (--skip-synthesis flag set)');
    return result;
  }

  if (!filteredPapers.length) {
    warn('Zero papers after filter — synthesis skipped');
    return result;
  }

  let synth;
  try {
    synth = await synthesizeNovelty({
      pico: c.inputs.pico,
      keywords: c.inputs.keywords,
      studyType: c.inputs.studyType || 'tte',
      therapeuticArea: { primary: c.inputs.therapeuticArea },
      rawIdea: c.description,
      filteredPapers,
      researchRunId: research.researchRunId,
      retrievalMeta: research.retrieval || {},
      preLLMSaturationFlag: retrievalStats.preLLMSaturationFlag ?? false
    });
  } catch (err) {
    result.passed = false;
    result.failures.push(`synthesizeNovelty threw: ${err.message}`);
    fail(`synthesizeNovelty failed: ${err.message}`);
    return result;
  }

  result.saturationFlag = synth.saturationFlag;
  result.noveltyFlag = synth.noveltyFlag;
  result.noveltyScore = synth.noveltyScore;
  result.gapStatement = synth.gapStatement || null;
  result.whatIsKnown = synth.whatIsKnown || null;
  result.whatIsMissing = synth.whatIsMissing || null;

  info(`saturationFlag: ${synth.saturationFlag}  noveltyFlag: ${synth.noveltyFlag}  noveltyScore: ${synth.noveltyScore}`);
  if (result.gapStatement) {
    info(`gapStatement: "${result.gapStatement.slice(0, 120)}…"`);
  }

  // Saturation verdict assertions
  if (c.classification === 'saturated') {
    if (synth.saturationFlag !== true) {
      result.passed = false;
      result.failures.push(`saturationFlag should be true, got ${synth.saturationFlag}`);
      fail(`saturationFlag=false on a SATURATED case`);
    } else {
      pass(`saturationFlag=true (correct for saturated case)`);
    }
  }

  if (c.classification === 'novel') {
    if (synth.saturationFlag !== false) {
      result.passed = false;
      result.failures.push(`saturationFlag should be false, got ${synth.saturationFlag}`);
      fail(`saturationFlag=true on a NOVEL case — false positive`);
    } else {
      pass(`saturationFlag=false (correct for novel case)`);
    }
  }

  if (c.classification === 'borderline') {
    info(`EDGE saturationFlag: ${synth.saturationFlag} (log only — no assertion)`);
  }

  return result;
}

async function main() {
  console.log(`\n\x1b[1mNovelty Pipeline Eval — ${testSet.cases.length} cases total, running ${cases.length}\x1b[0m`);
  if (skipSynthesis) console.log('Mode: retrieval-only (--skip-synthesis)');

  let agents;
  try {
    agents = await loadAgents();
  } catch (err) {
    console.error(`Failed to load agents: ${err.message}`);
    console.error('Make sure PUBMED_API_KEY is set in .env and node_modules are installed.');
    process.exit(1);
  }

  const results = [];
  for (const c of cases) {
    const r = await runCase(c, agents);
    results.push(r);
  }

  // Summary
  const saturatedCases = results.filter((r) => r.classification === 'saturated');
  const novelCases = results.filter((r) => r.classification === 'novel');
  const edgeCases = results.filter((r) => r.classification === 'borderline');

  const satPassed = saturatedCases.filter((r) => r.passed).length;
  const novPassed = novelCases.filter((r) => r.passed).length;

  console.log('\n\x1b[1m─── Summary ───\x1b[0m');
  console.log(`Saturated: ${satPassed}/${saturatedCases.length} passed`);
  console.log(`Novel:     ${novPassed}/${novelCases.length} passed`);
  if (edgeCases.length) {
    console.log(`Edge:      ${edgeCases.length} (log only)`);
    for (const e of edgeCases) {
      console.log(`  ${e.id}: saturationFlag=${e.saturationFlag}  tier1Count=${e.tier1Count}`);
      if (e.landmarkPmidsFound?.length) {
        console.log(`    2025 landmark PMIDs in corpus: ${e.landmarkPmidsFound.join(', ')}`);
      }
    }
  }

  const allPassed =
    saturatedCases.every((r) => r.passed) && novelCases.every((r) => r.passed);
  console.log(allPassed ? '\n\x1b[32m✓ All assertions passed\x1b[0m' : '\n\x1b[31m✗ Some assertions failed\x1b[0m');

  // Write results
  const ts = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  const tag = isBaseline ? '-baseline' : '';
  const outPath = join(__dirname, 'results', `${ts}-novelty-eval${tag}.json`);
  mkdirSync(join(__dirname, 'results'), { recursive: true });
  writeFileSync(outPath, JSON.stringify({ runAt: new Date().toISOString(), cases: results }, null, 2));
  console.log(`\nResults written to: ${outPath}`);

  process.exit(allPassed ? 0 : 1);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
