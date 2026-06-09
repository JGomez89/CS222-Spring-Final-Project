import { useEffect, useState } from 'react';
import { ChevronDown, X } from 'lucide-react';

const TAG_STYLES = {
  initial: { bg: 'var(--tnx-neutral-bg)', color: 'var(--tnx-text-muted)', label: 'Initial' },
  novelty_failure: { bg: 'var(--tnx-danger-bg)', color: 'var(--tnx-danger-text)', label: 'Saturated' },
  manual_pivot: { bg: 'var(--tnx-blue-light)', color: 'var(--tnx-blue)', label: 'Manual pivot' },
  restored: { bg: 'var(--tnx-success-bg)', color: 'var(--tnx-success-text)', label: 'Restored' }
};

function formatTimestamp(iso) {
  try {
    return new Date(iso).toLocaleString(undefined, {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit'
    });
  } catch {
    return iso;
  }
}

function compactLine(pico) {
  return ['P', 'I', 'C', 'O']
    .map((axis) => {
      const val = pico?.[axis];
      return val ? `${axis}: ${val}` : null;
    })
    .filter(Boolean)
    .join(' | ');
}

function VersionLogEntry({ entry, isActive, expanded, onToggle, onRestore }) {
  const tag = TAG_STYLES[entry.tag] || TAG_STYLES.initial;

  return (
    <div
      className="border-b"
      style={{
        borderColor: 'var(--tnx-border-light)',
        borderLeft: isActive ? '2px solid var(--tnx-teal)' : undefined
      }}
    >
      <button
        type="button"
        onClick={onToggle}
        className="flex w-full items-center gap-2 px-3 py-2 text-left"
      >
        <span
          className="shrink-0 rounded px-1.5 py-0.5 text-[9px] font-medium"
          style={{ background: tag.bg, color: tag.color }}
        >
          {isActive ? 'Active' : tag.label}
        </span>
        <span className="min-w-0 flex-1 truncate text-[10px]" style={{ color: 'var(--tnx-text-secondary)' }}>
          {compactLine(entry.pico)}
        </span>
        <span className="shrink-0 font-mono text-[9px]" style={{ color: 'var(--tnx-text-muted)' }}>
          {entry.noveltyScore ?? '—'}
        </span>
        <ChevronDown
          size={12}
          style={{
            color: 'var(--tnx-text-muted)',
            transform: expanded ? 'rotate(180deg)' : 'rotate(0deg)',
            transition: 'transform 150ms ease'
          }}
        />
      </button>

      {expanded && (
        <div className="space-y-2 px-3 pb-3">
          {['P', 'I', 'C', 'O'].map((axis) => (
            <p key={axis} className="text-[10px] leading-relaxed" style={{ color: 'var(--tnx-text-primary)' }}>
              <span className="font-medium">{axis}:</span> {entry.pico?.[axis] || '—'}
            </p>
          ))}
          <p className="text-[9px]" style={{ color: 'var(--tnx-text-muted)' }}>
            Saved: {formatTimestamp(entry.timestamp)}
            {entry.noveltyScore != null ? ` · Score: ${entry.noveltyScore}/100` : ''}
          </p>
          {!isActive && (
            <button
              type="button"
              onClick={() => onRestore(entry)}
              className="w-full rounded border px-2 py-1.5 text-[10px] font-medium"
              style={{ borderColor: 'var(--tnx-border)', color: 'var(--tnx-text-secondary)' }}
            >
              Restore this version →
            </button>
          )}
        </div>
      )}
    </div>
  );
}

export function VersionLogDrawer({ open, versionLog, onClose, onRestore }) {
  const [expandedId, setExpandedId] = useState(null);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-label="PICO version history"
      className="tnx-pivot-version-log overflow-hidden border-t"
      style={{ borderColor: 'var(--tnx-yellow)', maxHeight: '320px' }}
    >
      <div
        className="flex items-center justify-between border-b px-3 py-2"
        style={{ borderColor: 'var(--tnx-border-light)', background: 'var(--tnx-neutral-bg)' }}
      >
        <span className="text-[13px] font-medium" style={{ color: 'var(--tnx-text-primary)' }}>
          PICO History ({versionLog.length} versions)
        </span>
        <button type="button" onClick={onClose} aria-label="Close version history">
          <X size={14} style={{ color: 'var(--tnx-text-muted)' }} />
        </button>
      </div>
      <div className="overflow-y-auto" style={{ maxHeight: '280px' }}>
        {versionLog.length === 0 && (
          <p className="px-3 py-4 text-center text-[10px]" style={{ color: 'var(--tnx-text-muted)' }}>
            No saved versions yet.
          </p>
        )}
        {versionLog.map((entry, index) => (
          <VersionLogEntry
            key={entry.id}
            entry={entry}
            isActive={index === 0}
            expanded={expandedId === entry.id}
            onToggle={() => setExpandedId(expandedId === entry.id ? null : entry.id)}
            onRestore={onRestore}
          />
        ))}
      </div>
    </div>
  );
}
