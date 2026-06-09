import { ProposalProvider, useProposal } from './context/ProposalContext.jsx';
import { ProjectIntelChecksProvider } from './context/ProjectIntelChecksContext.jsx';
import { WorkspaceShell } from './components/layout/WorkspaceShell.jsx';
import { ToolGate } from './components/shared/ToolGate.jsx';
import { isToolAccessible } from './utils/gates.js';
import { normalizeToolId } from './data/phases.js';

import { PicoBuilderWorkspace } from './components/phases/phase1/PicoBuilderWorkspace.jsx';
import { FeasibilityChecker } from './components/phases/phase1/FeasibilityChecker.jsx';

import { TemplateStudyMatcher } from './components/phases/phase2/TemplateStudyMatcher.jsx';
import { IndexEventBuilder } from './components/phases/phase2/IndexEventBuilder.jsx';
import { ConfounderClassifier } from './components/phases/phase2/ConfounderClassifier.jsx';
import { CohortDefinitionBuilder } from './components/phases/phase2/CohortDefinitionBuilder.jsx';
import { MentorCheckpoint } from './components/phases/phase2/MentorCheckpoint.jsx';

import { BackgroundWriter } from './components/phases/phase3/BackgroundWriter.jsx';
import { MethodsWriter } from './components/phases/phase3/MethodsWriter.jsx';
import { LimitationsGenerator } from './components/phases/phase3/LimitationsGenerator.jsx';
import { RubricGrader } from './components/phases/phase3/RubricGrader.jsx';
import { ProposalAssembler } from './components/phases/phase3/ProposalAssembler.jsx';
import { BroaderImpactWriter } from './components/phases/phase3/BroaderImpactWriter.jsx';

import { CohortVisualizer } from './components/phases/phase4/CohortVisualizer.jsx';
import { QueryBuilderGuide } from './components/phases/phase4/QueryBuilderGuide.jsx';
import { TemporalMapper } from './components/phases/phase4/TemporalMapper.jsx';
import { AnalysisChecklist } from './components/phases/phase4/AnalysisChecklist.jsx';

const TOOL_COMPONENTS = {
  picoBuilder: PicoBuilderWorkspace,
  feasibilityChecker: FeasibilityChecker,
  templateMatcher: TemplateStudyMatcher,
  indexEventBuilder: IndexEventBuilder,
  confounderClassifier: ConfounderClassifier,
  cohortDefinition: CohortDefinitionBuilder,
  mentorCheckpoint: MentorCheckpoint,
  backgroundWriter: BackgroundWriter,
  methodsWriter: MethodsWriter,
  limitationsGenerator: LimitationsGenerator,
  rubricGrader: RubricGrader,
  proposalAssembler: ProposalAssembler,
  broaderImpactWriter: BroaderImpactWriter,
  cohortVisualizer: CohortVisualizer,
  queryBuilderGuide: QueryBuilderGuide,
  temporalMapper: TemporalMapper,
  analysisChecklist: AnalysisChecklist
};

function ToolRouter() {
  const { state } = useProposal();

  const toolId = normalizeToolId(state.activeTool);
  const ActiveTool = TOOL_COMPONENTS[toolId] || PicoBuilderWorkspace;
  const accessible = isToolAccessible(state, toolId);

  return (
    <ToolGate met={accessible} message="Complete prior required steps in this phase before opening this tool.">
      <ActiveTool key={state.workspaceEpoch ?? 0} />
    </ToolGate>
  );
}

function AppContent() {
  return (
    <WorkspaceShell>
      <ToolRouter />
    </WorkspaceShell>
  );
}

export default function App() {
  return (
    <ProposalProvider>
      <ProjectIntelChecksProvider>
        <AppContent />
      </ProjectIntelChecksProvider>
    </ProposalProvider>
  );
}
