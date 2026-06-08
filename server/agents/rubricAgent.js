import { callLLM } from './llmClient.js';
import { getRubricCriteria } from './rubric.js';

const GRADER_SYSTEM_PROMPT = `You are a strict research proposal reviewer. For each criterion, search the proposal text for explicit evidence.
Return strict JSON:
{
  "grades": [
    { "criterion": "", "category": "Universal|TTE|CE|Methods", "verdict": "yes|no", "evidence": "", "suggestion": "" }
  ],
  "summary": { "passed": 0, "failed": 0, "total": 0 }
}
Return "yes" ONLY if evidence is clearly present. Return "no" if absent, vague, or implied but unstated.
For "no" verdicts, provide a one-sentence concrete suggestion.
Output JSON only.`;

function gradeLocally(proposal, criteria) {
  const text = Object.values(proposal.sections || {})
    .map((s) => `${s.title || ''}\n${s.content || ''}`)
    .join('\n')
    .toLowerCase();

  const grades = criteria.map((criterion) => {
    const key = criterion.toLowerCase();
    let verdict = 'no';
    let evidence = 'Not found in proposal text.';

    if (key.includes('trinetx') && text.includes('trinetx')) {
      verdict = 'yes';
      evidence = 'TriNetX network mentioned.';
    } else if (key.includes('palchuk') && text.includes('palchuk')) {
      verdict = 'yes';
      evidence = 'Palchuk citation present.';
    } else if (key.includes('dnhsr') && (text.includes('30442') || text.includes('dnhsr'))) {
      verdict = 'yes';
      evidence = 'DNHSR reference present.';
    } else if (key.includes('index event') && text.includes('index')) {
      verdict = 'yes';
      evidence = 'Index event discussed.';
    } else if (key.includes('inclusion') && text.includes('inclusion')) {
      verdict = 'yes';
      evidence = 'Inclusion criteria mentioned.';
    } else if (key.includes('research question') && text.includes('?')) {
      verdict = 'yes';
      evidence = 'Research question stated.';
    } else if (key.includes('prior study') && (text.includes('prior') || text.includes('gap'))) {
      verdict = 'yes';
      evidence = 'Prior work or gap referenced.';
    }

    return {
      criterion,
      category: 'Universal',
      verdict,
      evidence,
      suggestion: verdict === 'no' ? `Add explicit text addressing: ${criterion}.` : ''
    };
  });

  const passed = grades.filter((g) => g.verdict === 'yes').length;
  const total = grades.length;
  const passThreshold = studyType === 'tte' ? Math.ceil(total * 0.7) : Math.ceil(total * 0.75);
  return {
    grades,
    summary: {
      passed: passed >= passThreshold,
      passedCount: passed,
      failed: total - passed,
      total
    }
  };
}

export async function gradeProposal({ proposal, studyType }) {
  const criteria = getRubricCriteria(studyType);

  let parsed = null;
  try {
    parsed = await callLLM({
      system: GRADER_SYSTEM_PROMPT,
      user: JSON.stringify({ proposal, criteria, studyType }, null, 2),
      responseFormat: 'json'
    });
  } catch {
    parsed = null;
  }

  if (parsed?.grades?.length) {
    const passedCount = parsed.grades.filter((g) => g.verdict === 'yes').length;
    const total = parsed.grades.length;
    const passThreshold = studyType === 'tte' ? Math.ceil(total * 0.7) : Math.ceil(total * 0.75);
    return {
      grades: parsed.grades,
      summary: {
        passed: passedCount >= passThreshold,
        passedCount,
        failed: total - passedCount,
        total,
        ...(parsed.summary || {})
      }
    };
  }

  return gradeLocally(proposal, criteria);
}
