import { Check, ChevronDown, ChevronRight, Circle, Lock } from 'lucide-react';
import { useState } from 'react';
import { PHASES, normalizeToolId } from '../../data/phases.js';
import { useProposal } from '../../context/ProposalContext.jsx';
import {
  getPhaseStatus,
  getToolStatus,
  isPhaseUnlocked,
  isToolAccessible
} from '../../utils/gates.js';
import { AiStatusPanel } from './AiStatusPanel.jsx';

function StatusIcon({ status }) {
  if (status === 'complete') return <Check size={12} style={{ color: 'var(--tnx-step-complete)' }} />;
  if (status === 'active') return <Circle size={10} fill="currentColor" style={{ color: 'var(--tnx-step-active)' }} />;
  if (status === 'locked') return <Lock size={11} style={{ color: 'var(--tnx-step-locked)' }} />;
  return <Circle size={10} style={{ color: 'var(--tnx-step-locked)' }} />;
}

export function LeftNav() {
  const { state, setActiveTool, setActivePhase } = useProposal();
  const activeTool = normalizeToolId(state.activeTool);
  const [expanded, setExpanded] = useState(() => new Set([state.activePhase]));

  const togglePhase = (phaseId) => {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(phaseId)) next.delete(phaseId);
      else next.add(phaseId);
      return next;
    });
  };

  const selectTool = (phaseId, toolId) => {
    if (!isToolAccessible(state, toolId)) return;
    setActivePhase(phaseId);
    setActiveTool(toolId);
  };

  return (
    <aside
      className="flex h-full min-h-0 w-56 shrink-0 flex-col overflow-hidden border-r"
      style={{ background: 'var(--tnx-sidebar-bg)', borderColor: 'var(--tnx-sidebar-border)' }}
    >
      <nav className="min-h-0 flex-1 overflow-y-auto p-2">
        {PHASES.map((phase) => {
          const phaseStatus = getPhaseStatus(state, phase.id);
          const unlocked = isPhaseUnlocked(state, phase.id);
          const isExpanded = expanded.has(phase.id);

          return (
            <div key={phase.id} className="mb-1">
              <button
                type="button"
                onClick={() => {
                  if (unlocked) {
                    togglePhase(phase.id);
                    if (!isExpanded) setActivePhase(phase.id);
                  }
                }}
                disabled={!unlocked}
                className="flex w-full items-center gap-2 rounded px-2 py-1.5 text-left text-[12px] disabled:opacity-50"
                style={{
                  background: state.activePhase === phase.id ? phase.bg : 'transparent',
                  color: state.activePhase === phase.id ? phase.text : 'var(--tnx-sidebar-text)'
                }}
              >
                <StatusIcon status={phaseStatus} />
                {isExpanded ? <ChevronDown size={12} /> : <ChevronRight size={12} />}
                <span className="font-medium">{phase.shortLabel}</span>
              </button>
              {isExpanded && unlocked && (
                <ul className="ml-4 mt-0.5 space-y-0.5 border-l pl-2" style={{ borderColor: 'var(--tnx-border-light)' }}>
                  {phase.tools.map((tool) => {
                    const toolStatus = getToolStatus(state, tool.id);
                    const accessible = isToolAccessible(state, tool.id);
                    return (
                      <li key={tool.id}>
                        <button
                          type="button"
                          disabled={!accessible}
                          onClick={() => selectTool(phase.id, tool.id)}
                          className="flex w-full items-center gap-2 rounded px-2 py-1 text-left text-[11px] disabled:cursor-not-allowed disabled:opacity-40"
                          style={{
                            background: activeTool === tool.id ? 'var(--tnx-sidebar-active-bg)' : 'transparent',
                            color: activeTool === tool.id ? 'var(--tnx-sidebar-active-text)' : 'var(--tnx-text-secondary)',
                            borderLeft: activeTool === tool.id ? '2px solid var(--tnx-sidebar-active-border)' : '2px solid transparent'
                          }}
                        >
                          <StatusIcon status={accessible ? toolStatus : 'locked'} />
                          <span>{tool.label}</span>
                          {tool.optional && (
                            <span className="ml-auto text-[9px] opacity-60">opt</span>
                          )}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          );
        })}
      </nav>
      <AiStatusPanel />
    </aside>
  );
}
