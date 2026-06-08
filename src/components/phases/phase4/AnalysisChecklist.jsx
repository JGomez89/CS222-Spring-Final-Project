import { useProposal } from '../../../context/ProposalContext.jsx';
import { ToolShell } from '../../shared/ToolShell.jsx';

export function AnalysisChecklist() {
  const { state, updateField } = useProposal();
  const items = state.analysisChecklist?.length
    ? state.analysisChecklist
    : (state.designTemplate?.analysisChecklist || []);

  const toggle = (id) => {
    const next = items.map((item) =>
      item.id === id ? { ...item, confirmed: !item.confirmed } : item
    );
    updateField('analysisChecklist', next);
  };

  return (
    <ToolShell title="Analysis Plan Checklist" description="Confirm TriNetX tools match your study type before running on the platform.">
      <ul className="space-y-3">
        {items.map((item) => (
          <li key={item.id} className="flex items-start gap-3 rounded border p-3 text-[11px]" style={{ borderColor: 'var(--tnx-border)' }}>
            <input type="checkbox" checked={Boolean(item.confirmed)} onChange={() => toggle(item.id)} className="mt-0.5" />
            <div>
              <p className="font-medium">{item.label}</p>
              <p className="mt-1" style={{ color: 'var(--tnx-text-secondary)' }} title={item.tooltip}>{item.tooltip}</p>
            </div>
          </li>
        ))}
      </ul>
    </ToolShell>
  );
}
