import { Loader2 } from 'lucide-react';
import { AnnotatedDescription } from '../panel/ProjectSummarySection.jsx';
import { buildSpecificAim } from '../../utils/pivotSpecificAim.js';

function hasPicoContent(pico = {}) {
  return ['population', 'exposure', 'outcome'].some((key) => String(pico[key] || '').trim());
}

export function FocusResearchQuestion({
  displayPico,
  rawIdea = '',
  summary = null,
  summaryLoading = false,
  scrollRef = null
}) {
  const instantQuestion = buildSpecificAim(displayPico);
  const picoPopulated = hasPicoContent(displayPico);
  const aiFresh = Boolean(summary?.workingTitle && !summary?.isStale);
  const segments = summary?.description?.segments || [];

  let body = null;

  if (!picoPopulated) {
    if (rawIdea.trim()) {
      body = (
        <p className="text-[12px] leading-relaxed" style={{ color: 'var(--tnx-text-primary)' }}>
          {rawIdea.trim()}
        </p>
      );
    } else {
      body = (
        <p className="text-[12px] italic leading-relaxed" style={{ color: 'var(--tnx-text-muted)' }}>
          Research question pending.
        </p>
      );
    }
  } else if (aiFresh) {
    body = (
      <div className="space-y-1.5">
        <p className="text-[13px] font-medium leading-relaxed" style={{ color: 'var(--tnx-text-primary)' }}>
          {summary.workingTitle}
        </p>
        {segments.length > 0 && (
          <AnnotatedDescription segments={segments} />
        )}
      </div>
    );
  } else {
    body = (
      <p className="text-[12px] leading-relaxed" style={{ color: 'var(--tnx-text-primary)' }}>
        {instantQuestion}
      </p>
    );
  }

  const label = picoPopulated ? 'Focus research question' : 'Starting idea';

  return (
    <div ref={scrollRef} className="tnx-focus-research-question mb-3 rounded-lg border px-3 py-2.5">
      <div className="mb-1.5 flex items-center justify-between gap-2">
        <p
          className="text-[9px] font-medium uppercase tracking-wide"
          style={{ color: 'var(--tnx-text-muted)' }}
        >
          {label}
        </p>
        {summaryLoading && picoPopulated && (
          <span className="inline-flex items-center gap-1 text-[9px]" style={{ color: 'var(--tnx-text-muted)' }}>
            <Loader2 size={10} className="animate-spin" />
            Refining…
          </span>
        )}
      </div>
      {body}
    </div>
  );
}
