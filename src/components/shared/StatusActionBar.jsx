export default function StatusActionBar({ leftLabel, leftValue, rightLabel, rightValue, children }) {
  return (
    <div className="status-action-bar">
      <div>
        {leftLabel && <div className="micro-label">{leftLabel}</div>}
        {leftValue && <div className="micro-value">{leftValue}</div>}
      </div>
      <div style={{ display: 'flex', gap: '7px', alignItems: 'center' }}>{children}</div>
      <div style={{ textAlign: 'right' }}>
        {rightLabel && <div className="micro-label">{rightLabel}</div>}
        {rightValue && <div className="micro-value">{rightValue}</div>}
      </div>
    </div>
  );
}
