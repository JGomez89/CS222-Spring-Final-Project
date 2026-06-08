import { Sparkles } from 'lucide-react';

export function AgentBadge({ size = 12 }) {
  return (
    <span
      className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[9px] font-medium uppercase tracking-wide"
      style={{ background: 'var(--tnx-blue-light)', color: 'var(--tnx-blue)' }}
    >
      <Sparkles size={size} />
      Agent
    </span>
  );
}
