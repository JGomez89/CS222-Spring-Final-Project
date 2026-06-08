import { useCallback, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { getQuotesForRef } from '../../utils/gapStatement.js';

function findPaper(priorWork, ref) {
  return priorWork.find((p) => p.relevanceRank === ref) || priorWork[ref - 1];
}

function HoverTile({ anchorRect, refNum, gap, priorWork, onEnter, onLeave }) {
  const quotes = getQuotesForRef(gap, refNum);
  const paper = findPaper(priorWork, refNum);
  const tileRef = useRef(null);
  const [tileRect, setTileRect] = useState(null);

  const measure = useCallback((node) => {
    tileRef.current = node;
    if (node) setTileRect(node.getBoundingClientRect());
  }, []);

  const viewportW = typeof window !== 'undefined' ? window.innerWidth : 800;
  const viewportH = typeof window !== 'undefined' ? window.innerHeight : 600;
  const width = 288;
  const measuredH = tileRect?.height ?? 160;
  let left = anchorRect.left;
  let top = anchorRect.bottom + 6;

  if (left + width > viewportW - 12) {
    left = Math.max(12, viewportW - width - 12);
  }
  if (top + measuredH > viewportH - 12) {
    top = Math.max(12, anchorRect.top - measuredH - 6);
  }

  return createPortal(
    <div
      ref={measure}
      className="pointer-events-auto max-w-xs rounded-lg border p-3 shadow-lg"
      style={{
        position: 'fixed',
        top,
        left,
        width,
        zIndex: 60,
        background: 'var(--tnx-surface)',
        borderColor: 'var(--tnx-border)'
      }}
      onMouseEnter={onEnter}
      onMouseLeave={onLeave}
    >
      <p className="text-[10px] font-medium uppercase tracking-wide" style={{ color: 'var(--tnx-text-muted)' }}>
        Source [{refNum}]
      </p>
      {paper?.title && (
        <p className="mt-1 text-[11px] font-medium leading-snug" style={{ color: 'var(--tnx-text-primary)' }}>
          {paper.title}
          {paper.year ? ` (${paper.year})` : ''}
        </p>
      )}
      {quotes.length > 0 ? (
        <ul className="mt-2 space-y-2">
          {quotes.map((item, index) => (
            <li
              key={`${item.section}-${index}`}
              className="rounded border-l-2 py-0.5 pl-2"
              style={{ borderColor: 'var(--tnx-blue)' }}
            >
              <p className="text-[9px] font-medium" style={{ color: 'var(--tnx-text-muted)' }}>
                {item.section}
              </p>
              <p className="mt-0.5 text-[10px] italic leading-relaxed" style={{ color: 'var(--tnx-text-secondary)' }}>
                &ldquo;{item.quote.replace(/^"|"$/g, '')}&rdquo;
              </p>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-2 text-[10px]" style={{ color: 'var(--tnx-text-muted)' }}>
          {paper?.summary || 'No excerpts linked to this reference yet.'}
        </p>
      )}
    </div>,
    document.body
  );
}

export function GapRefHoverTile({ refNum, gap, priorWork = [], className = '', children }) {
  const anchorRef = useRef(null);
  const hideTimer = useRef(null);
  const [open, setOpen] = useState(false);
  const [anchorRect, setAnchorRect] = useState(null);

  const show = () => {
    clearTimeout(hideTimer.current);
    const rect = anchorRef.current?.getBoundingClientRect();
    if (!rect) return;
    setAnchorRect(rect);
    setOpen(true);
  };

  const scheduleHide = () => {
    clearTimeout(hideTimer.current);
    hideTimer.current = setTimeout(() => {
      setOpen(false);
      setAnchorRect(null);
    }, 120);
  };

  return (
    <>
      <a
        ref={anchorRef}
        href={`#ref-${refNum}`}
        className={className}
        onMouseEnter={show}
        onMouseLeave={scheduleHide}
        onFocus={show}
        onBlur={scheduleHide}
        onClick={(e) => e.stopPropagation()}
      >
        {children ?? refNum}
      </a>
      {open && anchorRect && (
        <HoverTile
          anchorRect={anchorRect}
          refNum={refNum}
          gap={gap}
          priorWork={priorWork}
          onEnter={show}
          onLeave={scheduleHide}
        />
      )}
    </>
  );
}
