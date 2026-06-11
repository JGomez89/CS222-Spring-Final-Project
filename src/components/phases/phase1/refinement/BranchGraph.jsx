import { useMemo } from 'react';
import {
  buildEdgePath,
  computeBranchGraphLayout,
  NODE_RADIUS
} from '../../../../utils/refinementTree/branchGraphLayout.js';
import { buildVersionNodeAriaLabel } from './VersionNodeHoverTile.jsx';

const HIT_RADIUS = 12;
const CURRENT_RING_EXTRA = 3;

export function BranchGraph({
  rootNode,
  currentNodeId,
  onRestore,
  onNodeHover,
  onNodeLeave,
  onNodeFocus,
  onNodeBlur,
  focusedNodeId
}) {
  const layout = useMemo(() => computeBranchGraphLayout(rootNode), [rootNode]);
  const nodeById = useMemo(
    () => new Map(layout.nodes.map((n) => [n.nodeId, n])),
    [layout.nodes]
  );

  if (!layout.nodes.length) {
    return (
      <p className="py-8 text-center text-[10px]" style={{ color: 'var(--tnx-text-muted)' }}>
        No history yet.
      </p>
    );
  }

  return (
    <div className="overflow-x-auto overflow-y-auto">
      <svg
        role="img"
        aria-label="Refinement version history"
        width={layout.width}
        height={layout.height}
        className="block min-w-full"
      >
        <g aria-hidden="true">
          {layout.edges.map((edge) => {
            const parent = nodeById.get(edge.fromId);
            const child = nodeById.get(edge.toId);
            if (!parent || !child) return null;
            return (
              <path
                key={`${edge.fromId}-${edge.toId}`}
                d={buildEdgePath(parent, child)}
                fill="none"
                stroke={edge.abandoned ? 'var(--tnx-text-muted)' : 'var(--tnx-teal)'}
                strokeWidth={edge.abandoned ? 1.5 : 2}
                strokeDasharray={edge.abandoned ? '4 3' : undefined}
                opacity={edge.abandoned ? 0.45 : 1}
              />
            );
          })}
        </g>

        {layout.nodes.map(({ nodeId, x, y, node }) => {
          const isCurrent = nodeId === currentNodeId;
          const isFocused = nodeId === focusedNodeId;
          const isAbandoned = node.isAbandoned;
          const isActive = node.isActive && !isAbandoned;
          const r = isCurrent ? NODE_RADIUS + CURRENT_RING_EXTRA : NODE_RADIUS;

          return (
            <g key={nodeId}>
              {isCurrent && (
                <circle
                  cx={x}
                  cy={y}
                  r={r + 3}
                  fill="none"
                  stroke="var(--tnx-teal)"
                  strokeWidth={2}
                  opacity={0.35}
                  aria-hidden="true"
                />
              )}
              <circle
                cx={x}
                cy={y}
                r={r}
                fill={
                  isCurrent || isActive
                    ? 'var(--tnx-teal)'
                    : isAbandoned
                      ? 'var(--tnx-surface)'
                      : 'var(--tnx-border)'
                }
                stroke={
                  isAbandoned
                    ? 'var(--tnx-text-muted)'
                    : isActive || isCurrent
                      ? 'var(--tnx-teal)'
                      : 'var(--tnx-border)'
                }
                strokeWidth={isAbandoned ? 1.5 : 2}
                strokeDasharray={isAbandoned ? '3 2' : undefined}
                opacity={isAbandoned ? 0.55 : 1}
                aria-hidden="true"
              />
              <foreignObject
                x={x - HIT_RADIUS}
                y={y - HIT_RADIUS}
                width={HIT_RADIUS * 2}
                height={HIT_RADIUS * 2}
              >
                <button
                  type="button"
                  aria-label={buildVersionNodeAriaLabel(node, isCurrent)}
                  aria-current={isCurrent ? 'true' : undefined}
                  className="h-full w-full rounded-full border-0 bg-transparent p-0 outline-none focus-visible:ring-2 focus-visible:ring-[var(--tnx-teal)]"
                  style={{ cursor: 'pointer' }}
                  onClick={() => onRestore?.(nodeId)}
                  onMouseEnter={(e) => onNodeHover?.(nodeId, e.currentTarget.getBoundingClientRect())}
                  onMouseLeave={() => onNodeLeave?.()}
                  onFocus={(e) => onNodeFocus?.(nodeId, e.currentTarget.getBoundingClientRect())}
                  onBlur={() => onNodeBlur?.()}
                />
              </foreignObject>
              {isFocused && (
                <circle
                  cx={x}
                  cy={y}
                  r={HIT_RADIUS}
                  fill="none"
                  stroke="var(--tnx-teal)"
                  strokeWidth={1}
                  strokeDasharray="2 2"
                  opacity={0.5}
                  aria-hidden="true"
                />
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
}
