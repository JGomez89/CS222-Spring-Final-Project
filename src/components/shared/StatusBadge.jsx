const VARIANTS = {
  green: 'status-badge--green',
  blue: 'status-badge--blue',
  amber: 'status-badge--amber',
  red: 'status-badge--red'
};

export default function StatusBadge({ variant = 'blue', icon, children }) {
  return (
    <span className={`status-badge ${VARIANTS[variant] || VARIANTS.blue}`}>
      {icon && <i className={`ti ${icon}`} aria-hidden="true" />}
      {children}
    </span>
  );
}
