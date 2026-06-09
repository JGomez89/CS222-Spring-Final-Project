export function RevealSection({ show, children, className = '', delayMs = 0 }) {
  if (!show) return null;

  return (
    <div
      className={`tnx-reveal grid ${className}`}
      style={{ animationDelay: delayMs ? `${delayMs}ms` : undefined }}
    >
      <div className="min-h-0 overflow-visible py-1">{children}</div>
    </div>
  );
}

export function MorphPanel({ show, children, className = '' }) {
  return (
    <div
      className={`tnx-morph-panel grid ${show ? 'tnx-morph-panel--open' : 'tnx-morph-panel--closed'} ${className}`}
    >
      <div className="min-h-0 overflow-hidden">{children}</div>
    </div>
  );
}
