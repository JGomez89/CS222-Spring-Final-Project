import StatusBadge from '../shared/StatusBadge.jsx';
import { useApp } from '../../context/AppContext.jsx';

export default function ExportButton() {
  const { state, dispatch } = useApp();
  const canExport = state.gradeResult?.advancement === true;

  function handleTriNetXGuide() {
    if (!canExport) return;
    dispatch({ type: 'SET_SCREEN', payload: 'trinetx' });
  }

  function handleExport() {
    if (!canExport || !state.proposalText) return;
    const blob = new Blob([state.proposalText], { type: 'text/markdown' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'proposal.md';
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
      {canExport && (
        <StatusBadge variant="green">Ready to export</StatusBadge>
      )}
      <button
        type="button"
        className="btn-secondary"
        onClick={handleTriNetXGuide}
        disabled={!canExport}
      >
        <i className="ti ti-database" aria-hidden="true" />
        TriNetX Guide
      </button>
      <button type="button" className="btn-primary" onClick={handleExport} disabled={!canExport}>
        <i className="ti ti-file-download" aria-hidden="true" />
        Export Markdown
      </button>
    </div>
  );
}
