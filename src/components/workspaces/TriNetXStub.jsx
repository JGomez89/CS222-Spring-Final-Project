import {
  BarChart3,
  Calendar,
  CheckSquare,
  Code,
  Users
} from 'lucide-react';
import { getWorkspace } from '../../data/workspaces.js';

const TOOLS = [
  {
    icon: BarChart3,
    title: 'Cohort Visualizer',
    body: 'Generate a CONSORT-style cohort flow diagram from approved proposal state.',
    tag: 'Coming soon'
  },
  {
    icon: Code,
    title: 'Query Builder Guide',
    body: 'Translate cohort definitions into TriNetX MUST HAVE / CANNOT HAVE query logic.',
    tag: 'Coming soon'
  },
  {
    icon: Calendar,
    title: 'Temporal Mapper',
    body: 'Map index event, washout, and follow-up windows onto a visual timeline.',
    tag: 'Coming soon'
  },
  {
    icon: CheckSquare,
    title: 'Analysis Plan Checklist',
    body: 'Confirm Compare Outcomes, KM, Cox PH, and PSM configuration before export.',
    tag: 'Coming soon'
  },
  {
    icon: Users,
    title: 'Cohort Definition Export',
    body: 'Export cohort JSON for TriNetX Query Builder import.',
    tag: 'Coming soon'
  }
];

export function TriNetXStub() {
  const ws = getWorkspace('trinetx');

  return (
    <div>
      <div className="mb-4 flex items-start gap-3">
        <div
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg"
          style={{ background: ws.bg, color: ws.text }}
        >
          <BarChart3 size={18} />
        </div>
        <div>
          <h2 className="text-[15px] font-medium">TriNetX Study Builder</h2>
          <p className="text-xs leading-relaxed" style={{ color: 'var(--tnx-text-secondary)' }}>
            Configure TriNetX-ready queries, cohort diagrams, and analysis checklists from your
            approved proposal. Complete Proposal Generator steps to unlock full outputs.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
        {TOOLS.map((tool) => {
          const Icon = tool.icon;
          return (
            <div
              key={tool.title}
              className="rounded-lg border p-3"
              style={{ background: 'var(--tnx-surface)', borderColor: 'var(--tnx-border)' }}
            >
              <div className="mb-2 flex items-center gap-2">
                <div
                  className="flex h-[22px] w-[22px] items-center justify-center rounded"
                  style={{ background: ws.bg, color: ws.text }}
                >
                  <Icon size={12} />
                </div>
                <span className="text-xs font-medium">{tool.title}</span>
              </div>
              <p className="mb-2 text-[11px] leading-relaxed" style={{ color: 'var(--tnx-text-secondary)' }}>
                {tool.body}
              </p>
              <span
                className="inline-block rounded-lg px-1.5 py-0.5 text-[10px] font-medium"
                style={{ background: 'var(--tnx-neutral-bg)', color: 'var(--tnx-text-muted)' }}
              >
                {tool.tag}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
