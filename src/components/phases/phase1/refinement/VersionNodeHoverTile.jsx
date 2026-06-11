import { useCallback, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ELEMENT_LABELS } from '../../../../utils/refinementTree/types.js';

function formatTimestamp(ms) {
  if (!ms) return '';
  try {
    return new Date(ms).toLocaleString(undefined, {
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit'
    });
  } catch {
    return '';
  }
}

function getNodeStatus(node, isCurrent) {
  if (isCurrent) return { label: 'Current', bg: 'var(--tnx-teal-light)', color: 'var(--tnx-teal)' };
  if (node.isAbandoned) {
    return { label: 'Abandoned', bg: 'var(--tnx-neutral-bg)', color: 'var(--tnx-text-muted)' };
  }
  if (node.isActive) {
    return { label: 'Active', bg: 'var(--tnx-teal-light)', color: 'var(--tnx-teal)' };
  }
  return { label: 'Inactive', bg: 'var(--tnx-neutral-bg)', color: 'var(--tnx-text-muted)' };
}

export function buildVersionNodeAriaLabel(node, isCurrent) {
  const parts = [ELEMENT_LABELS[node.picoElement] || node.picoElement];
  if (node.studentChoice?.locked) {
    const choice = node.options[node.studentChoice.optionIndex]?.label;
    if (choice) parts.push(choice);
  }
  const deepIdx = node.deepeningChoice?.subOptionIndex;
  if (deepIdx != null) {
    const deepLabel = node.deepening?.options?.[deepIdx]?.label;
    if (deepLabel) parts.push(deepLabel);
  }
  if (isCurrent) parts.push('current');
  else if (node.isAbandoned) parts.push('abandoned branch');
  return parts.join(', ');
}

export function VersionNodeHoverTile({ anchorRect, node, isCurrent, onEnter, onLeave }) {
  const tileRef = useRef(null);
  const [tileRect, setTileRect] = useState(null);

  const measure = useCallback((el) => {
    tileRef.current = el;
    if (el) setTileRect(el.getBoundingClientRect());
  }, []);

  const choiceLabel =
    node.studentChoice?.locked ? node.options[node.studentChoice.optionIndex]?.label : null;
  const deepIdx = node.deepeningChoice?.subOptionIndex;
  const deepeningLabel =
    deepIdx != null ? node.deepening?.options?.[deepIdx]?.label : null;
  const status = getNodeStatus(node, isCurrent);
  const timestamp = formatTimestamp(node.lastAccessedAt || node.createdAt);

  const viewportW = typeof window !== 'undefined' ? window.innerWidth : 800;
  const viewportH = typeof window !== 'undefined' ? window.innerHeight : 600;
  const width = 260;
  const measuredH = tileRect?.height ?? 140;
  let left = anchorRect.left + anchorRect.width / 2 - width / 2;
  let top = anchorRect.bottom + 8;

  if (left + width > viewportW - 12) {
    left = Math.max(12, viewportW - width - 12);
  }
  if (left < 12) left = 12;
  if (top + measuredH > viewportH - 12) {
    top = Math.max(12, anchorRect.top - measuredH - 8);
  }

  return createPortal(
    <div
      ref={measure}
      className="pointer-events-auto rounded-lg border p-3 shadow-lg"
      style={{
        position: 'fixed',
        top,
        left,
        width,
        zIndex: 70,
        background: 'var(--tnx-surface)',
        borderColor: 'var(--tnx-border)'
      }}
      onMouseEnter={onEnter}
      onMouseLeave={onLeave}
    >
      <div className="flex items-start justify-between gap-2">
        <p className="text-[11px] font-medium" style={{ color: 'var(--tnx-text-primary)' }}>
          {ELEMENT_LABELS[node.picoElement]}
        </p>
        <span
          className="shrink-0 rounded px-1.5 py-0.5 text-[9px] font-medium"
          style={{ background: status.bg, color: status.color }}
        >
          {status.label}
        </span>
      </div>

      {choiceLabel && (
        <p className="mt-1.5 text-[10px] leading-relaxed" style={{ color: 'var(--tnx-text-secondary)' }}>
          {choiceLabel}
        </p>
      )}

      {deepeningLabel && (
        <p className="mt-1 text-[10px] italic" style={{ color: 'var(--tnx-text-muted)' }}>
          {deepeningLabel}
        </p>
      )}

      {timestamp && (
        <p className="mt-2 text-[9px]" style={{ color: 'var(--tnx-text-muted)' }}>
          {timestamp}
        </p>
      )}

      {!isCurrent && (
        <p className="mt-2 text-[9px] font-medium" style={{ color: 'var(--tnx-teal)' }}>
          Click to restore this branch
        </p>
      )}
    </div>,
    document.body
  );
}
