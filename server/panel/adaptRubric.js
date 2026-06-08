import { callLLM } from '../agents/llmClient.js';
import { getRubricCriteria } from '../agents/rubric.js';

const AUTO_FAIL_PATTERNS = [
  { id: 'D1', pattern: /dnhsr|30442|human subjects/i, label: 'D1 — IRB / human subjects' },
  { id: 'TTE2', pattern: /active comparator|non-user|untreated/i, label: 'TTE2 — Active comparator' },
  { id: 'TTE4', pattern: /index event|index date|time zero|time-zero/i, label: 'TTE4 — Index event' }
];

function countMethodsPercent(proposalText) {
  const sections = proposalText.split(/^## /m);
  let methodsWords = 0;
  let totalWords = 0;
  sections.forEach((sec) => {
    const words = sec.split(/\s+/).filter(Boolean).length;
    totalWords += words;
    if (/method/i.test(sec)) methodsWords += words;
  });
  return totalWords ? Math.round((methodsWords / totalWords) * 100) : 0;
}

function mapGradesToRubricCheck(grades, proposalText, studyType) {
  const universalCore = grades.slice(0, 10).map((g, i) => ({
    id: `A${(i % 5) + 1}`,
    label: g.criterion,
    status: g.verdict === 'yes' ? 'pass' : 'fail',
    isAutoFail: /dnhsr|30442/i.test(g.criterion),
    revisionNote: g.verdict === 'no' ? g.suggestion : undefined
  }));

  const tteModule = studyType === 'tte'
    ? grades.slice(10).map((g, i) => ({
        id: `TTE${i + 1}`,
        label: g.criterion,
        status: g.verdict === 'yes' ? 'pass' : 'fail',
        isAutoFail: /active comparator|index event/i.test(g.criterion),
        revisionNote: g.verdict === 'no' ? g.suggestion : undefined
      }))
    : undefined;

  const autoFailsTriggered = [];
  AUTO_FAIL_PATTERNS.forEach(({ id, pattern }) => {
    const grade = grades.find((g) => pattern.test(g.criterion) && g.verdict === 'no');
    if (grade) autoFailsTriggered.push(id);
  });
  if (!/dnhsr|30442/i.test(proposalText)) autoFailsTriggered.push('D1');

  const methodsWordPercent = countMethodsPercent(proposalText);
  const revisionInstructions = grades
    .filter((g) => g.verdict === 'no')
    .map((g, i) => ({
      criterionId: `R${i + 1}`,
      deficiency: g.evidence || 'Criterion not met.',
      correction: g.suggestion || 'Add explicit text addressing this criterion.'
    }));

  const status = autoFailsTriggered.length ? 'fail' : 'pass';

  return {
    status,
    isHardBlock: autoFailsTriggered.length > 0,
    universalCore,
    tteModule,
    autoFailsTriggered: [...new Set(autoFailsTriggered)],
    methodsWordPercent,
    revisionInstructions,
    grades
  };
}

export async function adaptRubricCheck({ proposalText, studyType, pico }) {
  const criteria = getRubricCriteria(studyType);
  const proposal = {
    sections: Object.fromEntries(
      proposalText.split(/^## /m).filter(Boolean).map((block) => {
        const [title, ...rest] = block.split('\n');
        return [title.trim(), { title: title.trim(), content: rest.join('\n').trim() }];
      })
    )
  };

  let grades = [];
  try {
    const parsed = await callLLM({
      system: `Strict proposal reviewer. Return JSON: { "grades": [{ "criterion", "verdict": "yes|no", "evidence", "suggestion" }] }`,
      user: JSON.stringify({ proposal, criteria, studyType, pico }),
      responseFormat: 'json'
    });
    grades = parsed?.grades || [];
  } catch {
    grades = criteria.map((c) => ({
      criterion: c,
      verdict: proposalText.toLowerCase().includes(c.split(' ')[0].toLowerCase()) ? 'yes' : 'no',
      evidence: 'Automated scan.',
      suggestion: `Add explicit text for: ${c}.`
    }));
  }

  return { check: mapGradesToRubricCheck(grades, proposalText, studyType) };
}
