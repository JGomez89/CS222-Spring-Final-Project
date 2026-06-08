import { Loader2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useProposal } from '../../../context/ProposalContext.jsx';
import { ToolShell } from '../../shared/ToolShell.jsx';
import { apiClient } from '../../../utils/api.js';

export function CohortVisualizer() {
  const { state, updateField } = useProposal();
  const [loading, setLoading] = useState(false);

  const generate = async () => {
    setLoading(true);
    try {
      const result = await apiClient.generateDiagram({
        studyType: state.studyType,
        cohortA: state.cohortA,
        cohortB: state.cohortB,
        inclusionCriteria: state.cohortA?.inclusion,
        exclusionCriteria: state.cohortA?.exclusion,
        indexEvent: state.indexEvent,
        psmRequired: state.designTemplate?.psmRequired
      });
      updateField('cohortDiagramSpec', result.diagramSpec || result);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!state.cohortDiagramSpec?.nodes?.length) generate();
  }, []);

  const spec = state.cohortDiagramSpec || {};

  return (
    <ToolShell title="Cohort Visualizer" description="CONSORT-style flowchart with placeholder n=yyy,yyy — not live TriNetX counts.">
      <button type="button" onClick={generate} disabled={loading} className="mb-4 rounded px-3 py-2 text-[12px] font-medium" style={{ background: 'var(--tnx-blue)', color: 'var(--tnx-blue-text)' }}>
        {loading ? <Loader2 size={14} className="animate-spin" /> : 'Regenerate diagram'}
      </button>
      <svg viewBox="0 0 400 320" className="w-full rounded border" style={{ borderColor: 'var(--tnx-border)', background: 'white' }}>
        {(spec.nodes || []).map((node, i) => (
          <g key={node.id || i}>
            <rect x={node.x} y={node.y} width={node.w || 160} height={node.h || 40} rx={4} fill="white" stroke="#172B4D" strokeWidth={1} />
            <text x={node.x + (node.w || 160) / 2} y={node.y + (node.h || 40) / 2 + 4} textAnchor="middle" fontSize={10} fill="#172B4D">{node.label}</text>
          </g>
        ))}
        {(spec.edges || []).map((edge, i) => (
          <line key={i} x1={edge.x1} y1={edge.y1} x2={edge.x2} y2={edge.y2} stroke="#6B778C" strokeWidth={1} markerEnd="url(#arrow)" />
        ))}
        <defs>
          <marker id="arrow" markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto">
            <path d="M0,0 L6,3 L0,6" fill="#6B778C" />
          </marker>
        </defs>
      </svg>
    </ToolShell>
  );
}
