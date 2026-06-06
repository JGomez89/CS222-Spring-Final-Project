import { ChevronDown, ChevronRight, Loader2, Sparkles } from 'lucide-react';
import { useState } from 'react';
import axios from 'axios';
import { useProposal } from '../../context/ProposalContext.jsx';
import { ProsCons } from '../shared/ProsCons.jsx';

const SECTION_ORDER = [
  'significance',
  'novelty',
  'researchQuestion',
  'studyDesign',
  'cohortDefinition',
  'comparatorIndex',
  'psm',
  'outcomesStats',
  'measurabilityLimitations',
  'broaderImpacts',
  'humanSubjects',
  'timeline',
  'references'
];

export function Step8_Draft() {
  const { state, updateField, markStepComplete } = useProposal();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [expanded, setExpanded] = useState({});

  async function generateDraft() {
    setLoading(true);
    setError('');
    try {
      const { data } = await axios.post('/api/proposal/generate', {
        studyType: state.studyType,
        pico: state.pico,
        cohortA: state.cohortA,
        cohortB: state.cohortB,
        comparatorType: state.comparatorType,
        indexEvent: state.indexEvent,
        washoutMonths: state.washoutMonths,
        outcomes: state.outcomes,
        psmCovariates: state.psmCovariates,
        measurability: state.measurability,
        limitations: state.limitations,
        priorWork: state.priorWork,
        gapStatement: state.gapStatement,
        designTemplate: state.designTemplate,
        statisticalMeasure: state.statisticalMeasure,
        followUp: state.followUp
      });
      updateField('draft', {
        sections: data.sections || {},
        concerns: Object.fromEntries(
          Object.entries(data.sections || {}).map(([key, section]) => [key, section.concerns || []])
        )
      });
      setExpanded({ [SECTION_ORDER[0]]: true });
    } catch (err) {
      setError(err.response?.data?.detail || err.message || 'Draft generation failed.');
    } finally {
      setLoading(false);
    }
  }

  function updateSection(key, content) {
    updateField('draft', {
      ...state.draft,
      sections: {
        ...state.draft.sections,
        [key]: { ...state.draft.sections[key], content }
      }
    });
  }

  function dismissConcern(sectionKey, index) {
    const concerns = [...(state.draft.concerns[sectionKey] || [])];
    concerns[index] = { ...concerns[index], dismissed: true };
    updateField('draft', {
      ...state.draft,
      concerns: { ...state.draft.concerns, [sectionKey]: concerns }
    });
  }

  function handleComplete() {
    if (Object.keys(state.draft.sections).length) {
      markStepComplete(8, 'Draft generated');
    }
  }

  const sections = state.draft.sections;

  return (
    <div>
      <h2 className="mb-1 text-lg font-semibold">Draft Proposal</h2>
      <p className="mb-6 text-sm" style={{ color: 'var(--tnx-text-secondary)' }}>
        Assemble the hybrid GRFP-framed + TriNetX-methods proposal.
      </p>

      <button
        type="button"
        className="mb-6 flex items-center gap-2 rounded px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
        style={{ background: 'var(--tnx-blue)' }}
        disabled={loading}
        onClick={generateDraft}
      >
        {loading ? <Loader2 size={16} className="animate-spin" /> : <Sparkles size={16} />}
        Generate draft
      </button>

      {error ? (
        <p className="mb-4 text-sm" style={{ color: 'var(--tnx-danger-text)' }}>
          {error}
        </p>
      ) : null}

      <div className="space-y-3">
        {SECTION_ORDER.filter((key) => sections[key]).map((key) => {
          const section = sections[key];
          const isOpen = expanded[key];
          return (
            <div
              key={key}
              className="rounded-lg border"
              style={{ background: 'var(--tnx-surface)', borderColor: 'var(--tnx-border)' }}
            >
              <div className="flex items-center justify-between px-4 py-3">
                <button
                  type="button"
                  className="flex items-center gap-2 font-semibold"
                  onClick={() => setExpanded({ ...expanded, [key]: !isOpen })}
                >
                  {isOpen ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
                  {section.title || key}
                </button>
                <ProsCons
                  concerns={state.draft.concerns[key] || []}
                  onDismiss={(i) => dismissConcern(key, i)}
                />
              </div>
              {isOpen ? (
                <div className="border-t px-4 py-3" style={{ borderColor: 'var(--tnx-border-light)' }}>
                  <textarea
                    className="w-full rounded border p-3 text-sm"
                    style={{ borderColor: 'var(--tnx-border)', minHeight: '120px' }}
                    value={section.content || ''}
                    onChange={(e) => updateSection(key, e.target.value)}
                  />
                </div>
              ) : null}
            </div>
          );
        })}
      </div>

      {Object.keys(sections).length > 0 ? (
        <button
          type="button"
          className="mt-6 rounded px-6 py-2 text-sm font-semibold text-white"
          style={{ background: 'var(--tnx-blue)' }}
          onClick={handleComplete}
        >
          Mark draft complete
        </button>
      ) : null}
    </div>
  );
}
