import { useCallback, useEffect, useRef, useState } from 'react';
import { GitBranch, X } from 'lucide-react';
import { BranchGraph } from './BranchGraph.jsx';
import { VersionNodeHoverTile } from './VersionNodeHoverTile.jsx';

function findNodeById(rootNode, nodeId) {
  if (!rootNode || !nodeId) return null;
  if (rootNode.nodeId === nodeId) return rootNode;
  for (const child of rootNode.childNodes?.values() || []) {
    const found = findNodeById(child, nodeId);
    if (found) return found;
  }
  return null;
}

export function VersionHistoryDrawer({ open, rootNode, currentNodeId, onRestore, onClose }) {
  const [hoveredNodeId, setHoveredNodeId] = useState(null);
  const [focusedNodeId, setFocusedNodeId] = useState(null);
  const [anchorRect, setAnchorRect] = useState(null);
  const hideTimer = useRef(null);

  const clearHideTimer = () => {
    if (hideTimer.current) {
      clearTimeout(hideTimer.current);
      hideTimer.current = null;
    }
  };

  const scheduleHide = useCallback(() => {
    clearHideTimer();
    hideTimer.current = setTimeout(() => {
      setHoveredNodeId(null);
      if (!focusedNodeId) {
        setAnchorRect(null);
      }
    }, 120);
  }, [focusedNodeId]);

  const showTile = useCallback((nodeId, rect) => {
    clearHideTimer();
    setHoveredNodeId(nodeId);
    setAnchorRect(rect);
  }, []);

  const handleNodeFocus = useCallback((nodeId, rect) => {
    clearHideTimer();
    setFocusedNodeId(nodeId);
    setHoveredNodeId(nodeId);
    setAnchorRect(rect);
  }, []);

  const handleNodeBlur = useCallback(() => {
    setFocusedNodeId(null);
    scheduleHide();
  }, [scheduleHide]);

  useEffect(() => {
    if (!open) {
      setHoveredNodeId(null);
      setFocusedNodeId(null);
      setAnchorRect(null);
      clearHideTimer();
      return undefined;
    }
    const onKey = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const tileNodeId = hoveredNodeId || focusedNodeId;
  const tileNode = tileNodeId ? findNodeById(rootNode, tileNodeId) : null;

  return (
    <div
      className="fixed inset-y-0 right-0 z-50 flex min-w-[22rem] w-96 flex-col border-l shadow-lg"
      style={{ borderColor: 'var(--tnx-border)', background: 'var(--tnx-surface)' }}
    >
      <div
        className="flex items-center justify-between border-b px-4 py-3"
        style={{ borderColor: 'var(--tnx-border-light)' }}
      >
        <div className="flex items-center gap-2" title="Version history">
          <GitBranch size={14} style={{ color: 'var(--tnx-text-muted)' }} aria-hidden="true" />
          <span className="sr-only">Version history</span>
        </div>
        <button type="button" onClick={onClose} className="rounded p-1" aria-label="Close drawer">
          <X size={14} />
        </button>
      </div>
      <div className="flex-1 overflow-auto p-4">
        <BranchGraph
          rootNode={rootNode}
          currentNodeId={currentNodeId}
          focusedNodeId={focusedNodeId}
          onRestore={onRestore}
          onNodeHover={showTile}
          onNodeLeave={scheduleHide}
          onNodeFocus={handleNodeFocus}
          onNodeBlur={handleNodeBlur}
        />
      </div>

      {tileNode && anchorRect && (
        <VersionNodeHoverTile
          anchorRect={anchorRect}
          node={tileNode}
          isCurrent={tileNodeId === currentNodeId}
          onEnter={clearHideTimer}
          onLeave={scheduleHide}
        />
      )}
    </div>
  );
}
