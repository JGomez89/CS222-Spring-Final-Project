import { TopBar } from './TopBar.jsx';
import { LeftNav } from './LeftNav.jsx';
import { ProjectIntelPanel } from '../panel/ProjectIntelPanel.jsx';
import { AiProviderFloatingTile } from './AiProviderFloatingTile.jsx';
import { useProposal } from '../../context/ProposalContext.jsx';
import { isProjectSetupConfirmed } from '../../utils/projectSetup.js';

export function WorkspaceShell({ children }) {
  const { state } = useProposal();
  const setupComplete = isProjectSetupConfirmed(state);

  return (
    <div className="flex h-full flex-col overflow-hidden">
      <TopBar />
      <div className="flex min-h-0 flex-1 overflow-hidden">
        <div
          className={`tnx-shell-panel tnx-shell-panel--left shrink-0 overflow-hidden ${setupComplete ? 'tnx-shell-panel--open' : ''}`}
        >
          <LeftNav />
        </div>
        <main
          className={`min-h-0 flex-1 overflow-y-auto p-6 ${setupComplete ? '' : 'tnx-focus-main'}`}
          style={{ background: 'var(--tnx-bg)' }}
        >
          {children}
        </main>
        <div
          className={`tnx-shell-panel tnx-shell-panel--right shrink-0 overflow-hidden ${setupComplete && state.rightPanelOpen ? 'tnx-shell-panel--open' : ''}`}
        >
          <ProjectIntelPanel />
        </div>
      </div>
      {!setupComplete && <AiProviderFloatingTile />}
    </div>
  );
}
