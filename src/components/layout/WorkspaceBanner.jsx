import { Database, FileText, Lightbulb, RefreshCw } from 'lucide-react';
import { useProposal } from '../../context/ProposalContext.jsx';
import {
  getFirstIncompleteStepInWorkspace,
  getWorkspace,
  WORKSPACES
} from '../../data/workspaces.js';

const WORKSPACE_ICONS = {
  idea: Lightbulb,
  studyDesign: RefreshCw,
  proposal: FileText,
  trinetx: Database
};

export function WorkspaceBanner() {
  const { state, setActiveWorkspace, setActiveStep } = useProposal();

  function handleWorkspaceClick(workspaceId) {
    setActiveWorkspace(workspaceId);
    const ws = getWorkspace(workspaceId);
    if (ws.stepIds.length) {
      const step = getFirstIncompleteStepInWorkspace(state, workspaceId);
      if (step) setActiveStep(step);
    }
  }

  return (
    <div className="ws-banner shrink-0 border-b" style={{ borderColor: 'var(--tnx-border)' }}>
      <div
        className="flex items-stretch px-4 py-2"
        style={{ background: 'var(--tnx-group-header)' }}
      >
        <div
          className="flex flex-1 overflow-hidden rounded-lg border"
          style={{ borderColor: 'var(--tnx-border)' }}
          role="tablist"
        >
          {WORKSPACES.map((ws) => {
            const Icon = WORKSPACE_ICONS[ws.id];
            const isActive = state.activeWorkspace === ws.id;
            return (
              <button
                key={ws.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                className="ws-tab flex flex-1 flex-col items-center border-r px-2 py-2 last:border-r-0"
                style={{
                  borderColor: 'var(--tnx-border)',
                  background: isActive ? ws.bg : 'var(--tnx-sidebar-bg)',
                  color: isActive ? ws.text : 'var(--tnx-text-secondary)'
                }}
                onClick={() => handleWorkspaceClick(ws.id)}
              >
                <span className="flex items-center gap-1.5 text-sm font-medium">
                  <Icon size={14} aria-hidden="true" />
                  <span>{ws.number}</span>
                </span>
                <span className="mt-0.5 text-center text-[10px] leading-tight tracking-wide">
                  {ws.label}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
