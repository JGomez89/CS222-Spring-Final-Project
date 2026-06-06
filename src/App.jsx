import { WorkspaceShell } from './components/layout/WorkspaceShell.jsx';
import { StepShell } from './components/shared/StepShell.jsx';
import { Step1_StudyType } from './components/steps/Step1_StudyType.jsx';
import { Step2_Idea } from './components/steps/Step2_Idea.jsx';
import { Step3_Questions } from './components/steps/Step3_Questions.jsx';
import { Step4_Novelty } from './components/steps/Step4_Novelty.jsx';
import { Step5_Pivot } from './components/steps/Step5_Pivot.jsx';
import { Step6_Methods } from './components/steps/Step6_Methods.jsx';
import { Step7_Measurability } from './components/steps/Step7_Measurability.jsx';
import { Step8_Draft } from './components/steps/Step8_Draft.jsx';
import { Step9_Rubric } from './components/steps/Step9_Rubric.jsx';
import { TriNetXStub } from './components/workspaces/TriNetXStub.jsx';
import { useProposal } from './context/ProposalContext.jsx';

const STEP_COMPONENTS = {
  1: Step1_StudyType,
  2: Step2_Idea,
  3: Step3_Questions,
  4: Step4_Novelty,
  5: Step5_Pivot,
  6: Step6_Methods,
  7: Step7_Measurability,
  8: Step8_Draft,
  9: Step9_Rubric
};

function StepRouter() {
  const { state } = useProposal();

  if (state.activeWorkspace === 'trinetx') {
    return <TriNetXStub />;
  }

  const ActiveStep = STEP_COMPONENTS[state.activeStep] || Step1_StudyType;
  return (
    <StepShell stepId={state.activeStep}>
      <ActiveStep />
    </StepShell>
  );
}

export default function App() {
  return (
    <WorkspaceShell>
      <StepRouter />
    </WorkspaceShell>
  );
}
