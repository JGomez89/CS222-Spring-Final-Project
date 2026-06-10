import { X } from 'lucide-react';
import { ELEMENT_LABELS } from '../../../../utils/refinementTree/types.js';

function TreeNode({ node, currentNodeId, onRestore }) {
  const isCurrent = node.nodeId === currentNodeId;
  const isActive = node.isActive && !node.isAbandoned;
  const isAbandoned = node.isAbandoned;

  const choiceLabel = node.studentChoice?.locked
    ? node.options[node.studentChoice.optionIndex]?.label
    : null;

  const children = [];
  if (node.childNodes?.size) {
    for (const child of node.childNodes.values()) {
      children.push(child);
    }
  }

  return (
    <li
      className="relative"
      style={{ opacity: isAbandoned ? 0.6 : 1 }}
      aria-current={isCurrent ? 'true' : undefined}
    >
      <button
        type="button"
        onClick={() => onRestore(node.nodeId)}
        className="flex w-full items-center gap-2 rounded px-2 py-1.5 text-left text-[10px]"
        style={{
          border: isActive ? '1px solid var(--tnx-teal)' : isAbandoned ? '1px dashed var(--tnx-border)' : '1px solid transparent',
          background: isActive ? 'var(--tnx-teal-light)' : 'transparent',
          color: isActive ? 'var(--tnx-teal)' : 'var(--tnx-text-secondary)'
        }}
      >
        <span
          className="h-2 w-2 shrink-0 rounded-full"
          style={{
            background: isCurrent ? 'var(--tnx-teal)' : isAbandoned ? 'transparent' : 'var(--tnx-border)',
            border: isAbandoned ? '1px dashed var(--tnx-text-muted)' : 'none'
          }}
        />
        <span>
          <span className="font-medium">{ELEMENT_LABELS[node.picoElement]}</span>
          {choiceLabel ? `: ${choiceLabel}` : ''}
        </span>
      </button>
      {children.length > 0 && (
        <ul className="ml-4 mt-1 flex flex-col gap-1 border-l pl-2" style={{ borderColor: 'var(--tnx-border-light)' }}>
          {children.map((child) => (
            <TreeNode
              key={child.nodeId}
              node={child}
              currentNodeId={currentNodeId}
              onRestore={onRestore}
            />
          ))}
        </ul>
      )}
    </li>
  );
}

export function VersionHistoryDrawer({ open, rootNode, currentNodeId, onRestore, onClose }) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-y-0 right-0 z-50 flex w-80 flex-col border-l shadow-lg"
      style={{ borderColor: 'var(--tnx-border)', background: 'var(--tnx-surface)' }}
    >
      <div className="flex items-center justify-between border-b px-4 py-3" style={{ borderColor: 'var(--tnx-border-light)' }}>
        <h3 className="text-[12px] font-medium">Version history</h3>
        <button type="button" onClick={onClose} className="rounded p-1" aria-label="Close drawer">
          <X size={14} />
        </button>
      </div>
      <div className="flex-1 overflow-y-auto p-4">
        <p className="mb-3 text-[10px]" style={{ color: 'var(--tnx-text-muted)' }}>
          Click a node to restore that branch. Abandoned paths are shown dashed.
        </p>
        <ul className="flex flex-col gap-1">
          {rootNode && (
            <TreeNode node={rootNode} currentNodeId={currentNodeId} onRestore={onRestore} />
          )}
        </ul>
      </div>
    </div>
  );
}
