import { useMemo } from 'react';
import { useProposal } from '../../context/ProposalContext.jsx';
import { getStudyType } from '../../data/studyTypes.js';
import { formatTherapeuticAreaLabel } from '../../data/therapeuticAreas.js';
import { getWorkspace } from '../../data/workspaces.js';

const PICO_ROWS = [
  ['population', 'Population'],
  ['exposure', 'Exposure / Intervention'],
  ['comparator', 'Comparator'],
  ['outcome', 'Outcome'],
  ['timeframe', 'Timeframe']
];

const NOVELTY_LABELS = {
  high: { label: 'High overlap', bg: 'var(--tnx-danger-bg)', text: 'var(--tnx-danger-text)' },
  adjacent: { label: 'Adjacent space', bg: 'var(--tnx-warn-bg)', text: 'var(--tnx-warn-text)' },
  novel: { label: 'Novel space', bg: 'var(--tnx-success-bg)', text: 'var(--tnx-success-text)' }
};

function Field({ label, value, empty = 'Not set yet' }) {
  const filled = Boolean(String(value || '').trim());
  return (
    <div className="mb-2 last:mb-0">
      <div
        className="mb-0.5 text-[10px] font-medium uppercase tracking-wide"
        style={{ color: 'var(--tnx-text-muted)' }}
      >
        {label}
      </div>
      <div
        className="text-[11px] leading-snug"
        style={{ color: filled ? 'var(--tnx-text-primary)' : 'var(--tnx-text-muted)' }}
      >
        {filled ? value : empty}
      </div>
    </div>
  );
}

function buildResearchQuestion(pico, rawIdea) {
  const { population, exposure, comparator, outcome, timeframe } = pico;
  if (population && exposure && outcome) {
    const parts = [
      `In ${population}`,
      exposure ? `does ${exposure}` : null,
      comparator ? `compared with ${comparator}` : null,
      outcome ? `affect ${outcome}` : null,
      timeframe ? `over ${timeframe}` : null
    ].filter(Boolean);
    return `${parts.join(', ')}?`.replace(', does', ', does');
  }
  return rawIdea.trim() || '';
}

export function StudySummaryPanel() {
  const { state } = useProposal();
  const studyType = getStudyType(state.studyType);
  const workspace = getWorkspace(state.activeWorkspace);

  const researchQuestion = useMemo(
    () => buildResearchQuestion(state.pico, state.rawIdea),
    [state.pico, state.rawIdea]
  );

  const picoFilledCount = PICO_ROWS.filter(([key]) =>
    String(state.pico[key] || '').trim()
  ).length;

  const novelty = state.noveltyFlag ? NOVELTY_LABELS[state.noveltyFlag] : null;

  return (
    <aside
      className="flex w-[260px] shrink-0 flex-col border-l"
      style={{ background: 'var(--tnx-surface)', borderColor: 'var(--tnx-border)' }}
    >
      <div className="border-b px-3 py-2.5" style={{ borderColor: 'var(--tnx-border)' }}>
        <div
          className="text-[10px] font-medium uppercase tracking-wide"
          style={{ color: 'var(--tnx-text-muted)' }}
        >
          Study Summary
        </div>
        <div className="text-xs font-medium" style={{ color: 'var(--tnx-text-primary)' }}>
          Live PICO
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-3 py-3">
        <section
          className="mb-3 rounded-lg border p-2.5"
          style={{ background: workspace.bg, borderColor: 'var(--tnx-border)' }}
        >
          <Field
            label="Study type"
            value={studyType?.name}
            empty="Select a study type (Step 1)"
          />
          <Field
            label="Therapeutic area"
            value={formatTherapeuticAreaLabel(
              state.therapeuticArea.primary,
              state.therapeuticArea.secondary
            )}
            empty="Set on Research Idea (Step 2)"
          />
          {studyType ? (
            <div className="mt-2 space-y-1 text-[10px]" style={{ color: workspace.text }}>
              <div>{studyType.trinetxFunction}</div>
              <div>PSM: {studyType.psmRequired ? 'Required' : 'Not required'}</div>
              {state.statisticalMeasure || studyType.defaultStatistic ? (
                <div>Stat: {state.statisticalMeasure || studyType.defaultStatistic}</div>
              ) : null}
            </div>
          ) : null}
        </section>

        <section
          className="mb-3 rounded-lg border p-2.5"
          style={{ background: 'var(--tnx-neutral-bg)', borderColor: 'var(--tnx-border)' }}
        >
          <div
            className="mb-1 text-[10px] font-medium uppercase tracking-wide"
            style={{ color: 'var(--tnx-text-muted)' }}
          >
            Research question
          </div>
          <p
            className="text-[11px] leading-relaxed"
            style={{
              color: researchQuestion ? 'var(--tnx-text-primary)' : 'var(--tnx-text-muted)'
            }}
          >
            {researchQuestion || 'Describe your idea in Step 2 to build a question.'}
          </p>
        </section>

        <section className="mb-3">
          <div className="mb-2 flex items-center justify-between">
            <span
              className="text-[10px] font-medium uppercase tracking-wide"
              style={{ color: 'var(--tnx-text-muted)' }}
            >
              PICO
            </span>
            <span className="text-[10px]" style={{ color: 'var(--tnx-text-secondary)' }}>
              {picoFilledCount}/5
            </span>
          </div>
          <div
            className="rounded-lg border p-2.5"
            style={{ background: 'var(--tnx-surface)', borderColor: 'var(--tnx-border)' }}
          >
            {PICO_ROWS.map(([key, label]) => (
              <Field key={key} label={label} value={state.pico[key]} />
            ))}
          </div>
        </section>

        {(state.gapStatement || state.noveltyFlag || state.priorWork.length > 0) && (
          <section
            className="rounded-lg border p-2.5"
            style={{ background: 'var(--tnx-surface)', borderColor: 'var(--tnx-border)' }}
          >
            <div
              className="mb-2 text-[10px] font-medium uppercase tracking-wide"
              style={{ color: 'var(--tnx-text-muted)' }}
            >
              Novelty & gap
            </div>
            {novelty ? (
              <span
                className="mb-2 inline-block rounded-lg px-1.5 py-0.5 text-[10px] font-medium"
                style={{ background: novelty.bg, color: novelty.text }}
              >
                {novelty.label}
              </span>
            ) : null}
            <Field
              label="Gap statement"
              value={state.gapStatement}
              empty="Run novelty check (Step 4)"
            />
            {state.priorWork.length > 0 ? (
              <div className="mt-2">
                <div
                  className="mb-1 text-[10px] font-medium uppercase tracking-wide"
                  style={{ color: 'var(--tnx-text-muted)' }}
                >
                  Closest prior work ({state.priorWork.length})
                </div>
                <ul className="space-y-1.5">
                  {state.priorWork.slice(0, 3).map((work, i) => (
                    <li
                      key={work.pmid || work.title || i}
                      className="text-[10px] leading-snug"
                      style={{ color: 'var(--tnx-text-secondary)' }}
                    >
                      <span className="font-medium" style={{ color: 'var(--tnx-text-primary)' }}>
                        {work.year || '—'}
                      </span>{' '}
                      · {work.title || 'Untitled'}
                      {work.closeness ? (
                        <span style={{ color: 'var(--tnx-text-muted)' }}> ({work.closeness})</span>
                      ) : null}
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </section>
        )}

        {state.indexEvent.description?.trim() && (
          <section
            className="mt-3 rounded-lg border p-2.5"
            style={{ background: 'var(--tnx-surface)', borderColor: 'var(--tnx-border)' }}
          >
            <div
              className="mb-2 text-[10px] font-medium uppercase tracking-wide"
              style={{ color: 'var(--tnx-text-muted)' }}
            >
              Design anchors
            </div>
            <Field label="Index event" value={state.indexEvent.description} />
            {state.comparatorType ? (
              <Field label="Comparator type" value={state.comparatorType} />
            ) : null}
            {state.outcomes.primary?.description ? (
              <Field label="Primary outcome" value={state.outcomes.primary.description} />
            ) : null}
          </section>
        )}
      </div>
    </aside>
  );
}
