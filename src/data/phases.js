export const PHASES = [
  {
    id: 1,
    key: 'pico',
    label: 'PICO Builder',
    shortLabel: 'PICO Builder',
    bg: 'var(--ws-idea-bg)',
    text: 'var(--ws-idea-text)',
    sub: 'var(--ws-idea-sub)',
    tools: [
      { id: 'picoBuilder', label: 'Project Idea & Refine', optional: false },
      { id: 'feasibilityChecker', label: 'Timeframe & Feasibility', optional: false }
    ]
  },
  {
    id: 2,
    key: 'buildDesign',
    label: 'Project Designer',
    shortLabel: 'Project Designer',
    bg: 'var(--ws-design-bg)',
    text: 'var(--ws-design-text)',
    sub: 'var(--ws-design-sub)',
    tools: [
      { id: 'templateMatcher', label: 'Template Matcher', optional: false },
      { id: 'indexEventBuilder', label: 'Index Event', optional: false },
      { id: 'confounderClassifier', label: 'Confounder Class.', optional: false },
      { id: 'cohortDefinition', label: 'Cohort Definition', optional: false },
      { id: 'mentorCheckpoint', label: 'Mentor Checkpoint', optional: false }
    ]
  },
  {
    id: 3,
    key: 'buildProposal',
    label: 'Build Proposal',
    shortLabel: 'Build Proposal',
    bg: 'var(--ws-proposal-bg)',
    text: 'var(--ws-proposal-text)',
    sub: 'var(--ws-proposal-sub)',
    tools: [
      { id: 'backgroundWriter', label: 'Background', optional: false },
      { id: 'methodsWriter', label: 'Methods', optional: false },
      { id: 'limitationsGenerator', label: 'Measurability', optional: false },
      { id: 'rubricGrader', label: 'Rubric Grader', optional: false },
      { id: 'proposalAssembler', label: 'Proposal Assembler', optional: false },
      { id: 'broaderImpactWriter', label: 'Broader Impact', optional: true }
    ]
  },
  {
    id: 4,
    key: 'trinetxBuilder',
    label: 'TriNetX Builder',
    shortLabel: 'TriNetX Builder',
    bg: 'var(--ws-trinetx-bg)',
    text: 'var(--ws-trinetx-text)',
    sub: 'var(--ws-trinetx-sub)',
    tools: [
      { id: 'cohortVisualizer', label: 'Cohort Visualizer', optional: false },
      { id: 'queryBuilderGuide', label: 'Query Builder', optional: false },
      { id: 'temporalMapper', label: 'Temporal Mapper', optional: false },
      { id: 'analysisChecklist', label: 'Analysis Checklist', optional: false }
    ]
  }
];

export const ALL_TOOLS = PHASES.flatMap((phase) =>
  phase.tools.map((tool) => ({ ...tool, phaseId: phase.id, phaseKey: phase.key }))
);

export function getPhase(phaseId) {
  return PHASES.find((p) => p.id === phaseId) || PHASES[0];
}

export function getTool(toolId) {
  return ALL_TOOLS.find((t) => t.id === toolId) || ALL_TOOLS[0];
}

export function getPhaseForTool(toolId) {
  const tool = getTool(toolId);
  return getPhase(tool.phaseId);
}

export function getFirstToolInPhase(phaseId) {
  return getPhase(phaseId).tools[0]?.id || 'picoBuilder';
}

export function getNextTool(toolId) {
  const normalized = normalizeToolId(toolId);
  const idx = ALL_TOOLS.findIndex((t) => t.id === normalized);
  if (idx < 0 || idx >= ALL_TOOLS.length - 1) return null;
  return ALL_TOOLS[idx + 1].id;
}

export function getPrevTool(toolId) {
  const normalized = normalizeToolId(toolId);
  const idx = ALL_TOOLS.findIndex((t) => t.id === normalized);
  if (idx <= 0) return null;
  return ALL_TOOLS[idx - 1].id;
}

const LEGACY_TOOL_IDS = {
  therapeuticArea: 'picoBuilder',
  studyType: 'picoBuilder',
  pico: 'picoBuilder',
  noveltyAgent: 'picoBuilder',
  pivotExplorer: 'picoBuilder',
  gapIdentifier: 'picoBuilder',
  gapPivot: 'picoBuilder',
  picoRefiner: 'picoBuilder'
};

export function normalizeToolId(toolId) {
  if (!toolId) return 'picoBuilder';
  const normalized = LEGACY_TOOL_IDS[toolId] || toolId;
  return ALL_TOOLS.some((t) => t.id === normalized) ? normalized : 'picoBuilder';
}
