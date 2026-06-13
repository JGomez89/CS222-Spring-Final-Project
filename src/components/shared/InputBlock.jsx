export default function InputBlock({ label, icon, children, htmlFor }) {
  return (
    <div className="input-block">
      {label && (
        <label className="input-block-label" htmlFor={htmlFor}>
          {icon && <i className={`ti ${icon}`} aria-hidden="true" />}
          {label}
        </label>
      )}
      {children}
    </div>
  );
}
