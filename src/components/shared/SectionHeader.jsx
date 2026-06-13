export default function SectionHeader({ icon, title, description, screenClass = '' }) {
  return (
    <div className={`section-header ${screenClass}`}>
      <div className="icon-well-lg">
        <i className={`ti ${icon}`} aria-hidden="true" />
      </div>
      <div>
        <h3>{title}</h3>
        {description && <p>{description}</p>}
      </div>
    </div>
  );
}
