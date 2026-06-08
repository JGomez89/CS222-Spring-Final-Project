import { ChevronRight } from 'lucide-react';
import { getPhaseForTool, getNextTool, normalizeToolId } from '../../data/phases.js';
import { getToolBlockers, isToolComplete } from '../../utils/gates.js';
import { isGatesBypassed } from '../../utils/devBypass.js';
import { useProposal } from '../../context/ProposalContext.jsx';

export function ToolShell({
  title,
  description,
  children,
  onContinue,
  continueLabel = 'Continue',
  wide = false,
  bare = false,
  hideContinue = false,
  topContent
}) {
  const { state, setActiveTool } = useProposal();
  const toolId = normalizeToolId(state.activeTool);
  const bypassed = isGatesBypassed(state);
  const canContinue = isToolComplete(state, toolId) || bypassed;
  const nextTool = getNextTool(toolId);
  const phase = getPhaseForTool(toolId);
  const blockers = canContinue ? [] : getToolBlockers(state, toolId);

  const handleContinue = () => {
    if (onContinue) {
      onContinue();
      return;
    }
    if (!canContinue || !nextTool) return;
    setActiveTool(nextTool);
  };

  return (
    <div className={`mx-auto ${wide ? 'max-w-6xl' : 'max-w-3xl'}`}>
      <div
        className="mb-4 rounded-lg px-4 py-3"
        style={{ background: phase.bg, color: phase.text }}
      >
        <p className="text-[10px] font-medium uppercase tracking-wider opacity-80">Phase {phase.id}</p>
        <h2 className="text-[15px] font-medium">{title}</h2>
        {description && (
          <p className="mt-1 text-[12px] leading-relaxed opacity-90">{description}</p>
        )}
      </div>
      {topContent && <div className="mb-4">{topContent}</div>}
      {bare ? (
        children
      ) : (
        <div
          className="rounded-lg border p-5"
          style={{ background: 'var(--tnx-surface)', borderColor: 'var(--tnx-border)' }}
        >
          {children}
        </div>
      )}
      <div className="mt-4 flex flex-col items-end gap-2">
        {blockers.length > 0 && (
          <ul className="w-full rounded border px-3 py-2 text-[11px]" style={{ borderColor: 'var(--tnx-warn-border)', background: 'var(--tnx-warn-bg)', color: 'var(--tnx-warn-text)' }}>
            {blockers.map((item) => (
              <li key={item}>• {item}</li>
            ))}
          </ul>
        )}
        {nextTool && !hideContinue && (
          <button
            type="button"
            disabled={!canContinue}
            onClick={handleContinue}
            className="inline-flex items-center gap-1 rounded px-4 py-2 text-[12px] font-medium disabled:cursor-not-allowed disabled:opacity-50"
            style={{
              background: canContinue ? 'var(--tnx-blue)' : 'var(--tnx-neutral-bg)',
              color: canContinue ? 'var(--tnx-blue-text)' : 'var(--tnx-neutral-text)'
            }}
          >
            {continueLabel}
            <ChevronRight size={14} />
          </button>
        )}
      </div>
    </div>
  );
}
