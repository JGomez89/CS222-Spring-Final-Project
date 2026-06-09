import { useEffect, useRef } from 'react';

export function SectionTile({
  title,
  children,
  className = '',
  footer = null,
  footerActive = false,
  showPreviewTab = false
}) {
  const pivotPreview = className.includes('tnx-study-design--pivot-preview');
  const hasFooter = footer != null;
  const sectionRef = useRef(null);
  const tabRef = useRef(null);

  // #region agent log
  useEffect(() => {
    if (!showPreviewTab || !sectionRef.current || !tabRef.current) return;
    const section = sectionRef.current;
    const tab = tabRef.current;
    const sRect = section.getBoundingClientRect();
    const tRect = tab.getBoundingClientRect();
    const sStyle = getComputedStyle(section);
    const tStyle = getComputedStyle(tab);
    const afterStyle = getComputedStyle(tab, '::after');
    fetch('http://127.0.0.1:7755/ingest/0c5d1790-428f-49b1-985a-586adafd85fb', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Debug-Session-Id': 'ee5085' },
      body: JSON.stringify({
        sessionId: 'ee5085',
        runId: 'post-fix-2',
        hypothesisId: 'H1-H5',
        location: 'SectionTile.jsx:preview-tab-metrics',
        message: 'Preview tab layout metrics',
        data: {
          sectionBorderWidth: sStyle.borderTopWidth,
          sectionBorderLeftWidth: sStyle.borderLeftWidth,
          sectionBorderRadius: sStyle.borderTopLeftRadius,
          sectionBoxShadow: sStyle.boxShadow,
          sectionOverflow: sStyle.overflow,
          tabPosition: tStyle.position,
          tabTop: tRect.top - sRect.top,
          tabLeft: tRect.left - sRect.left,
          tabBorderRadius: tStyle.borderTopLeftRadius,
          tabAfterContent: afterStyle.content,
          tabWidth: tRect.width,
          tabHeight: tRect.height,
          parentOverflow: section.parentElement
            ? getComputedStyle(section.parentElement).overflow
            : null
        },
        timestamp: Date.now()
      })
    }).catch(() => {});
  }, [showPreviewTab]);
  // #endregion

  return (
    <section
      ref={sectionRef}
      className={`tnx-floating-tile flex flex-col overflow-hidden rounded-lg ${pivotPreview ? 'border-[3px]' : 'border'} ${hasFooter ? '' : 'p-5'} ${className}`}
      style={{
        background: 'var(--tnx-surface)',
        ...(pivotPreview ? {} : { borderColor: 'var(--tnx-border)' })
      }}
    >
      {showPreviewTab && (
        <div className="tnx-pivot-preview-tab-row">
          <div
            ref={tabRef}
            className="tnx-pivot-preview-tab"
            role="status"
            aria-live="polite"
          >
            Preview Mode
          </div>
        </div>
      )}
      <div className={hasFooter ? 'p-5 pb-4' : ''}>
        {title && (
          <div className="mb-4">
            <h3 className="text-[13px] font-medium">{title}</h3>
          </div>
        )}
        {children}
      </div>
      {hasFooter && (
        <div
          className={`tnx-study-design-footer ${footerActive ? 'tnx-study-design-footer--active' : ''}`}
        >
          {footer}
        </div>
      )}
    </section>
  );
}
