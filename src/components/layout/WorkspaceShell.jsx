import { TopBar } from './TopBar.jsx';
import { WorkspaceBanner } from './WorkspaceBanner.jsx';
import { LeftNav } from './LeftNav.jsx';
import { StudySummaryPanel } from './StudySummaryPanel.jsx';

export function WorkspaceShell({ children }) {
  return (
    <div className="flex min-h-screen flex-col">
      <TopBar />
      <WorkspaceBanner />
      <div className="flex flex-1 overflow-hidden">
        <LeftNav />
        <main className="flex-1 overflow-y-auto p-6" style={{ background: 'var(--tnx-bg)' }}>
          {children}
        </main>
        <StudySummaryPanel />
      </div>
    </div>
  );
}
