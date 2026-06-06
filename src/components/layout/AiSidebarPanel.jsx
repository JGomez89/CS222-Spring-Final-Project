import { Loader2, MessageSquare, Square, Zap } from 'lucide-react';
import { useProposal } from '../../context/ProposalContext.jsx';
import { useHandsOffControl } from '../../hooks/useHandsOffControl.js';
import { CollaborativePrompt } from '../shared/CollaborativePrompt.jsx';

export function AiSidebarPanel() {
  const { state, dispatch, setAiMode } = useProposal();
  const { handsOffError, handleStartHandsOff, handleStop } = useHandsOffControl();

  const isCollaborative = state.aiMode === 'collaborative';
  const isHandsOff = state.aiMode === 'hands-off';

  return (
    <div className="border-t p-3" style={{ borderColor: 'var(--tnx-sidebar-border)' }}>
      <div
        className="mb-2 text-[10px] font-medium uppercase tracking-wide"
        style={{ color: 'var(--tnx-text-muted)' }}
      >
        AI Mode
      </div>

      <div className="mb-3 flex flex-col gap-1.5">
        <button
          type="button"
          className="flex w-full items-center justify-center gap-2 rounded border px-3 py-2 text-xs font-medium disabled:opacity-50"
          style={{
            background: isCollaborative ? 'var(--tnx-sidebar-active-bg)' : 'var(--tnx-sidebar-bg)',
            borderColor: isCollaborative ? 'var(--tnx-sidebar-active-border)' : 'var(--tnx-border)',
            color: isCollaborative ? 'var(--tnx-sidebar-active-text)' : 'var(--tnx-text-secondary)'
          }}
          disabled={state.handsOffRunning}
          onClick={() => {
            if (state.handsOffRunning) return;
            setAiMode('collaborative');
            dispatch({ type: 'HANDS_OFF_STOP' });
          }}
        >
          <MessageSquare size={14} />
          Collaborative Mode
        </button>

        {state.handsOffPausedAtStep && !state.handsOffRunning ? (
          <button
            type="button"
            className="flex w-full items-center justify-center gap-2 rounded border px-3 py-2 text-xs font-medium"
            style={{
              background: 'var(--tnx-yellow-light)',
              borderColor: 'var(--tnx-warn-border)',
              color: 'var(--tnx-warn-text)'
            }}
            onClick={handleStartHandsOff}
          >
            <Zap size={14} />
            Resume hands-off
          </button>
        ) : (
          <button
            type="button"
            className="flex w-full items-center justify-center gap-2 rounded border px-3 py-2 text-xs font-medium disabled:opacity-50"
            style={{
              background: isHandsOff ? 'var(--tnx-yellow-light)' : 'var(--tnx-sidebar-bg)',
              borderColor: isHandsOff ? 'var(--tnx-warn-border)' : 'var(--tnx-border)',
              color: isHandsOff ? 'var(--tnx-warn-text)' : 'var(--tnx-text-secondary)'
            }}
            disabled={state.handsOffRunning}
            onClick={handleStartHandsOff}
          >
            {state.handsOffRunning ? (
              <>
                <Loader2 size={14} className="animate-spin" />
                Hands-off running…
              </>
            ) : (
              <>
                <Zap size={14} />
                Hands-off Mode
              </>
            )}
          </button>
        )}

        <button
          type="button"
          className="flex w-full items-center justify-center gap-2 rounded border px-3 py-2 text-xs font-medium disabled:opacity-40"
          style={{
            background: 'var(--tnx-danger-bg)',
            borderColor: 'var(--tnx-danger-border)',
            color: 'var(--tnx-danger-text)'
          }}
          disabled={!state.handsOffRunning}
          onClick={handleStop}
        >
          <Square size={14} />
          Stop
        </button>
      </div>

      {handsOffError ? (
        <p className="mb-2 text-xs" style={{ color: 'var(--tnx-danger-text)' }}>
          {handsOffError}
        </p>
      ) : null}

      {isHandsOff && state.handsOffRunning ? (
        <div
          className="mb-2 flex items-center gap-2 rounded border px-2 py-2 text-xs"
          style={{
            background: 'var(--tnx-yellow-light)',
            borderColor: 'var(--tnx-warn-border)',
            color: 'var(--tnx-warn-text)'
          }}
        >
          <Loader2 size={12} className="animate-spin shrink-0" />
          Auto-generating step {state.activeStep}…
        </div>
      ) : null}

      {isHandsOff && state.handsOffPausedAtStep && !state.handsOffRunning ? (
        <div
          className="mb-2 rounded border px-2 py-2 text-xs leading-relaxed"
          style={{
            background: 'var(--tnx-yellow-light)',
            borderColor: 'var(--tnx-warn-border)',
            color: 'var(--tnx-warn-text)'
          }}
        >
          Paused after Step {state.handsOffPausedAtStep}. Review the main panel, then resume.
        </div>
      ) : null}

      {isCollaborative && state.activeWorkspace !== 'trinetx' ? (
        <CollaborativePrompt stepId={state.activeStep} variant="sidebar" />
      ) : null}
    </div>
  );
}
