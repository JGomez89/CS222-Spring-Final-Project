import { GAP_PARTS, gapHasContent, normalizeGapSection } from '../../utils/gapStatement.js';
import { GapRefHoverTile } from './GapRefHoverTile.jsx';

function RefLinks({ refs, gap, priorWork }) {
  if (!refs?.length) return null;
  return (
    <span className="whitespace-nowrap" style={{ color: 'var(--tnx-text-link)' }}>
      {' ('}
      {refs.map((ref, index) => (
        <span key={ref}>
          {index > 0 && ', '}
          <GapRefHoverTile
            refNum={ref}
            gap={gap}
            priorWork={priorWork}
            className="font-medium hover:underline"
          />
        </span>
      ))}
      )
    </span>
  );
}

export function GapStatementFields({ gap, priorWork = [], compact = false }) {
  const hasContent = gapHasContent(gap);

  return (
    <div className={compact ? '' : 'mb-4'}>
      {!compact && <p className="mb-3 text-[11px] font-medium">Research gap</p>}
      {!hasContent && !compact && (
        <p className="mb-3 text-[10px] italic" style={{ color: 'var(--tnx-text-muted)' }}>
          Generated automatically when you search prior work. Hover a citation number to view source excerpts.
        </p>
      )}
      <div className="space-y-2">
        {GAP_PARTS.map(({ key, label }, index) => {
          const bullets = normalizeGapSection(gap?.[key]);
          return (
            <div
              key={key}
              className="rounded border p-3"
              style={{ borderColor: 'var(--tnx-border)', background: 'var(--tnx-neutral-bg)' }}
            >
              <p className="mb-2 text-[10px] font-medium" style={{ color: 'var(--tnx-text-secondary)' }}>
                {index + 1}. {label}
              </p>
              {bullets.length > 0 ? (
                <ul className="list-disc space-y-1 pl-4 text-[11px] leading-relaxed">
                  {bullets.map((bullet, bulletIndex) => (
                    <li key={bulletIndex} style={{ color: 'var(--tnx-text-primary)' }}>
                      {bullet.text}
                      <RefLinks refs={bullet.refs} gap={gap} priorWork={priorWork} />
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-[11px]" style={{ color: 'var(--tnx-text-muted)' }}>
                  —
                </p>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
