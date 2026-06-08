import { PanelRightClose, PanelRightOpen } from 'lucide-react';
import { useProposal } from '../../context/ProposalContext.jsx';
import { isProjectSetupConfirmed } from '../../utils/projectSetup.js';

export function TopBar() {
  const { state, updateField } = useProposal();
  const setupComplete = isProjectSetupConfirmed(state);

  return (
    <header
      className="flex h-12 items-center justify-between px-4"
      style={{ background: 'var(--tnx-nav-bg)', color: 'var(--tnx-nav-text)' }}
    >
      <div>
        <span className="text-[13px] font-semibold">TriNetX</span>
        <span className="ml-2 text-[12px] opacity-80">Proposal Workspace</span>
      </div>
      {setupComplete && (
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => updateField('rightPanelOpen', !state.rightPanelOpen)}
            className="rounded p-1 opacity-80 hover:opacity-100"
            aria-label="Toggle project intel panel"
          >
            {state.rightPanelOpen ? <PanelRightClose size={16} /> : <PanelRightOpen size={16} />}
          </button>
        </div>
      )}
    </header>
  );
}
