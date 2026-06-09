import { RotateCcw } from 'lucide-react';
import { useProposal } from '../../context/ProposalContext.jsx';
import { useProjectIntelChecksContext } from '../../context/ProjectIntelChecksContext.jsx';
import { ProjectSummarySection } from './ProjectSummarySection.jsx';
import { SanityChecksSection } from './SanityChecksSection.jsx';
import { AdvancementGate } from './AdvancementGate.jsx';

export function ProjectIntelPanel() {
  const { state, updateField, setActivePhase, setProjectIntel, setTrinetxPatientN } = useProposal();
  const { forceRunAllChecks } = useProjectIntelChecksContext();

  if (!state.rightPanelOpen) return null;

  const intel = state.projectIntel || {};
  const checks = intel.checks || {};

  const handleTitleChange = (title) => {
    if (!intel.summary) return;
    setProjectIntel({ summary: { ...intel.summary, workingTitle: title } });
  };

  return (
    <aside
      className="flex h-full min-h-0 w-[320px] shrink-0 flex-col overflow-hidden border-l"
      style={{ background: 'var(--tnx-surface)', borderColor: 'var(--tnx-border)' }}
    >
      <div className="flex shrink-0 items-center justify-between border-b px-3 py-2" style={{ borderColor: 'var(--tnx-border)' }}>
        <div>
          <span className="text-[11px] font-semibold">Project Intel</span>
          <span
            className="ml-2 rounded px-1.5 py-0.5 text-[9px] font-medium"
            style={{ background: 'var(--tnx-blue-light)', color: 'var(--tnx-blue)' }}
          >
            Phase {state.activePhase}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={forceRunAllChecks}
            className="rounded p-1"
            title="Re-run all checks"
            style={{ color: 'var(--tnx-text-muted)' }}
          >
            <RotateCcw size={14} />
          </button>
          <button
            type="button"
            onClick={() => updateField('rightPanelOpen', false)}
            className="text-[10px]"
            style={{ color: 'var(--tnx-text-muted)' }}
          >
            Hide
          </button>
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto">
        <ProjectSummarySection summary={intel.summary} onTitleChange={handleTitleChange} />

        <SanityChecksSection
          checks={checks}
          checksRunning={intel.checksRunning}
          activePhase={state.activePhase}
          trinetxPatientN={intel.trinetxPatientN}
          onPatientNChange={setTrinetxPatientN}
          researchCorpus={intel.researchCorpus}
        />
      </div>

      <AdvancementGate
        gate={intel.advancementGate}
        checksRunning={intel.checksRunning}
        onAdvance={(phase) => phase && setActivePhase(phase)}
      />
    </aside>
  );
}
