export default function FloatingTile({ children, variant = '', className = '', as: Tag = 'div', ...props }) {
  const variantClass = variant ? `floating-tile--${variant}` : '';
  return (
    <Tag className={`floating-tile ${variantClass} ${className}`.trim()} {...props}>
      {children}
    </Tag>
  );
}
