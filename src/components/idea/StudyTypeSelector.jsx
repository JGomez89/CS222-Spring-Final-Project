import ContentCard from '../shared/ContentCard.jsx';
import StatusBadge from '../shared/StatusBadge.jsx';

const STUDY_TYPES = [
  { id: 'tte', label: 'Target Trial Emulation', active: true },
  { id: 'ce', label: 'Comparative Effectiveness', active: false },
  { id: 'da', label: 'Descriptive Analysis', active: false },
  { id: 'de', label: 'Drug Epidemiology', active: false }
];

export default function StudyTypeSelector() {
  return (
    <div>
      <div className="micro-label" style={{ marginBottom: '0.35rem' }}>Study Type</div>
      <div className="card-grid">
        {STUDY_TYPES.map((type) => (
          <ContentCard
            key={type.id}
            icon="ti-layout-grid"
            title={type.label}
            screenClass="screen-teal"
            className={type.active ? 'study-type-card--active' : 'study-type-card--disabled'}
            tags={
              type.active ? (
                <StatusBadge variant="green">Selected</StatusBadge>
              ) : (
                <span className="pill-tag">Coming soon</span>
              )
            }
          >
            {type.active
              ? 'TTE is the only supported study type for this workflow.'
              : 'Not available in this version.'}
          </ContentCard>
        ))}
      </div>
    </div>
  );
}
