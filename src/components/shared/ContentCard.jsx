export default function ContentCard({ icon, title, children, tags, className = '', screenClass = '' }) {
  return (
    <div className={`content-card ${className}`}>
      {title && (
        <div className="card-header">
          {icon && (
            <div className={`icon-well-sm ${screenClass}`}>
              <i className={`ti ${icon}`} aria-hidden="true" />
            </div>
          )}
          <h4 className="card-title">{title}</h4>
        </div>
      )}
      <div className="card-body">{children}</div>
      {tags && <div className="card-tags">{tags}</div>}
    </div>
  );
}
