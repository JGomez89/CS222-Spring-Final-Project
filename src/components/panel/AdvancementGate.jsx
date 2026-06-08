import { useProposal } from '../../context/ProposalContext.jsx';
import { isGatesBypassed } from '../../utils/devBypass.js';

export function AdvancementGate({ gate, checksRunning, onAdvance }) {
  const { state } = useProposal();
  const bypassed = isGatesBypassed(state);
  const blocked = !gate?.canAdvance;
  const checking = checksRunning?.fast;

  return (
    <div
      className="shrink-0 border-t px-3 py-3"
      style={{ borderColor: 'var(--tnx-border)', background: 'var(--tnx-surface)' }}
    >
      <h3 className="mb-2 text-[10px] font-semibold uppercase tracking-wide" style={{ color: 'var(--tnx-text-muted)' }}>
        Advancement Gate
      </h3>
      {bypassed && (
        <p className="mb-2 text-[10px]" style={{ color: 'var(--tnx-warn-text)' }}>
          Testing mode — advancement gates bypassed.
        </p>
      )}
      {checking ? (
        <p className="text-[11px]" style={{ color: 'var(--tnx-text-secondary)' }}>Checking…</p>
      ) : blocked ? (
        <>
          <p className="text-[11px] font-medium" style={{ color: 'var(--tnx-danger-text)' }}>Blocked</p>
          <ul className="mt-1 space-y-1">
            {(gate?.blockedBy || []).map((b) => (
              <li key={b.checkId} className="text-[10px]" style={{ color: 'var(--tnx-text-secondary)' }}>
                {b.message} — {b.action}
              </li>
            ))}
          </ul>
        </>
      ) : (
        <p className="text-[11px] font-medium" style={{ color: 'var(--tnx-success-text)' }}>Ready to advance</p>
      )}
      {(gate?.warnings || []).length > 0 && (
        <ul className="mt-2 space-y-0.5">
          {gate.warnings.map((w) => (
            <li key={w.checkId} className="text-[10px]" style={{ color: 'var(--tnx-warn-text)' }}>{w.message}</li>
          ))}
        </ul>
      )}
      <button
        type="button"
        disabled={blocked || checking || state.activePhase >= 4}
        onClick={() => onAdvance?.(gate?.targetPhase)}
        className="mt-3 w-full rounded px-3 py-2 text-[11px] font-medium disabled:opacity-40"
        style={{ background: 'var(--tnx-yellow)', color: 'var(--tnx-yellow-text)' }}
      >
        {blocked ? 'Blocked: fix coherency' : `Ready to advance → Phase ${gate?.targetPhase || state.activePhase + 1}`}
      </button>
    </div>
  );
}
