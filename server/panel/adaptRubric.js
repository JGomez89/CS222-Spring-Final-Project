import { gradeProposal } from '../agents/rubricAgent.js';

export async function adaptRubricCheck({ proposalText, studyType, pico }) {
  const raw = await gradeProposal({ proposalText, studyType, pico: pico || {} });
  return adaptRubricFromRaw(raw);
}

export function adaptRubricFromRaw(raw) {
  const { gradeResult, sentenceBank, wordCount } = raw;
  return {
    status: gradeResult.overallStatus === 'pass' ? 'pass' : 'fail',
    advancement: gradeResult.advancement,
    universalCore: gradeResult.universalCore,
    tteModule: gradeResult.tteModule,
    autoFails: gradeResult.autoFails,
    criteria: gradeResult.criteria,
    sentenceBank,
    wordCount,
    check: {
      status: gradeResult.overallStatus,
      score: `${gradeResult.universalCore.passCount}/${gradeResult.universalCore.totalCount}`,
      issues: gradeResult.criteria
        .filter((c) => c.status !== 'pass')
        .map((c) => ({ id: c.id, message: c.revisionInstruction }))
    },
    raw: gradeResult
  };
}
