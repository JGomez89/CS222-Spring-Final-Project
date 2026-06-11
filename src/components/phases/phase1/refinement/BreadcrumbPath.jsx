import { ELEMENT_LABELS } from '../../../../utils/refinementTree/types.js';

export function BreadcrumbPath({
  ancestorPath = [],
  currentElement,
  currentChoiceLabel = null,
  currentDeepeningLabel = null
}) {
  const steps = [...ancestorPath];
  if (currentElement && !steps.some((s) => s.element === currentElement)) {
    steps.push({
      element: currentElement,
      choiceLabel: currentChoiceLabel || '…',
      ...(currentDeepeningLabel ? { deepeningLabel: currentDeepeningLabel } : {})
    });
  }

  if (!steps.length) return null;

  return (
    <nav aria-label="Refinement path" className="mb-4 flex flex-wrap items-center gap-1">
      {steps.map((step, idx) => (
        <span key={`${step.element}-${idx}`} className="inline-flex items-center gap-1">
          {idx > 0 && (
            <span className="text-[10px]" style={{ color: 'var(--tnx-text-muted)' }}>
              →
            </span>
          )}
          <span
            className="rounded px-2 py-0.5 text-[10px]"
            style={{ background: 'var(--tnx-neutral-bg)', color: 'var(--tnx-text-secondary)' }}
          >
            <span className="font-medium" style={{ color: 'var(--tnx-teal)' }}>
              {ELEMENT_LABELS[step.element] || step.element}
            </span>
            {': '}
            {step.choiceLabel}
            {step.deepeningLabel ? ` (${step.deepeningLabel})` : ''}
          </span>
        </span>
      ))}
    </nav>
  );
}
