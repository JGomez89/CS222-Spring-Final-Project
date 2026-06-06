import { CheckCircle2, Circle } from 'lucide-react';
import { STEP_DEFINITIONS } from '../../data/studyTypes.js';
import { getWorkspace } from '../../data/workspaces.js';
import { useProposal } from '../../context/ProposalContext.jsx';
import { AiSidebarPanel } from './AiSidebarPanel.jsx';

export function LeftNav() {
  const { state, setActiveStep, getStepStatus } = useProposal();
  const workspace = getWorkspace(state.activeWorkspace);
  const visibleSteps = STEP_DEFINITIONS.filter((step) => workspace.stepIds.includes(step.id));

  return (
    <nav
      className="flex w-[260px] shrink-0 flex-col border-r"
      style={{ background: 'var(--tnx-sidebar-bg)', borderColor: 'var(--tnx-sidebar-border)' }}
    >
      <div className="px-4 py-3">
        <div className="text-xs font-medium" style={{ color: 'var(--tnx-text-secondary)' }}>
          {workspace.label}
        </div>
        <div className="text-[10px]" style={{ color: 'var(--tnx-text-muted)' }}>
          Workflow steps
        </div>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto">
        {visibleSteps.length === 0 ? (
          <p className="px-4 text-xs" style={{ color: 'var(--tnx-text-muted)' }}>
            No steps in this workspace yet. Phase 4 tools are coming soon.
          </p>
        ) : (
          visibleSteps.map((step) => {
            const status = getStepStatus(step.id);
            const isActive = status === 'active';
            const isComplete = status === 'complete';
            const isLocked = status === 'locked';

            return (
              <button
                key={step.id}
                type="button"
                disabled={isLocked}
                className="flex w-full items-center gap-2 border-l-[3px] px-4 py-2.5 text-left text-sm transition-colors"
                style={{
                  borderLeftColor: isActive ? 'var(--tnx-step-active)' : 'transparent',
                  background: isActive
                    ? 'var(--tnx-blue-light)'
                    : isComplete
                      ? 'var(--tnx-sidebar-hover-bg)'
                      : 'transparent',
                  color: isLocked ? 'var(--tnx-step-locked)' : 'var(--tnx-sidebar-text)',
                  fontWeight: isActive ? 600 : 400,
                  cursor: isLocked ? 'default' : 'pointer'
                }}
                onClick={() => !isLocked && setActiveStep(step.id)}
              >
                {isComplete ? (
                  <CheckCircle2 size={16} style={{ color: 'var(--tnx-step-complete)' }} />
                ) : isActive ? (
                  <Circle
                    size={16}
                    fill="var(--tnx-step-active)"
                    style={{ color: 'var(--tnx-step-active)' }}
                  />
                ) : (
                  <Circle size={16} style={{ color: 'var(--tnx-step-locked)' }} />
                )}
                <span>
                  {step.label}
                  {step.optional ? (
                    <span className="ml-1 text-xs" style={{ color: 'var(--tnx-text-muted)' }}>
                      (optional)
                    </span>
                  ) : null}
                </span>
              </button>
            );
          })
        )}
      </div>
      <AiSidebarPanel />
    </nav>
  );
}
