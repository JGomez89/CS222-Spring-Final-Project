import { Loader2, Square } from 'lucide-react';
import { useProposal } from '../../context/ProposalContext.jsx';

export function HandsOffOverlay() {
  const { state } = useProposal();

  if (state.aiMode !== 'hands-off') return null;

  if (state.handsOffRunning) {
    return (
      <div
        className="mb-4 flex items-center gap-2 rounded-lg border px-4 py-3 text-sm font-medium"
        style={{
          background: 'var(--tnx-yellow-light)',
          borderColor: 'var(--tnx-warn-border)',
          color: 'var(--tnx-warn-text)'
        }}
      >
        <Loader2 size={16} className="animate-spin" />
        Hands-off mode running…
      </div>
    );
  }

  if (state.handsOffPausedAtStep) {
    return (
      <div
        className="mb-4 rounded-lg border px-4 py-3 text-sm"
        style={{
          background: 'var(--tnx-yellow-light)',
          borderColor: 'var(--tnx-warn-border)',
          color: 'var(--tnx-warn-text)'
        }}
      >
        Paused after Step {state.handsOffPausedAtStep}. Review the main panel, then click{' '}
        <strong>Resume hands-off</strong> in the AI panel below.
      </div>
    );
  }

  return null;
}

export function HandsOffStopHint() {
  const { state, stopHandsOff } = useProposal();
  if (!state.handsOffRunning) return null;

  return (
    <button
      type="button"
      className="ai-stop-btn flex items-center gap-1 rounded px-2 py-1 text-xs font-medium"
      style={{ background: 'var(--tnx-danger-bg)', color: 'var(--tnx-danger-text)' }}
      onClick={stopHandsOff}
    >
      <Square size={12} />
      Stop
    </button>
  );
}
