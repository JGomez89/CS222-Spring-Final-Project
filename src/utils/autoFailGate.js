/**
 * Client-side mirror of server autoFailGate.
 * Boolean logic only — no LLM. Recomputes live on spec edit.
 *
 * Returns { pass, blockers, ambers }
 * blockers: C18, C20 — disable "Generate" button
 * ambers:   C13       — show warning but allow generation
 */

const CRITERIA = [
  {
    id: 'C18',
    label: 'Non-user comparator',
    severity: 'blocker',
    check: (spec) => spec?.comparator?.type === 'non-user',
    message: 'Non-user comparator violates active-comparator design requirement.',
    routeTo: 'Fix comparator in Phase 2 TriNetX tools'
  },
  {
    id: 'C20',
    label: 'Missing index event',
    severity: 'blocker',
    check: (spec) => !String(spec?.indexEvent || '').trim(),
    message: 'Index event (time zero) must be defined.',
    routeTo: 'Define index event before generating'
  },
  {
    id: 'C13',
    label: 'IRB determination missing',
    severity: 'amber',
    check: (spec) => !String(spec?.irbDetermination || '').trim(),
    message: 'IRB determination missing — DNHSR #30442 text will be injected.',
    routeTo: null
  }
];

export function runAutoFailGate(designSpec) {
  const blockers = [];
  const ambers = [];

  for (const criterion of CRITERIA) {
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
