import { Loader2 } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import axios from 'axios';
import { useProposal } from '../../context/ProposalContext.jsx';
import { getSectionsForStep } from '../../data/collaborativeSections.js';
import {
  applyCollaborativeAnswer,
  fetchCollaborativePrompt,
  getCurrentSection
} from '../../hooks/useCollaborative.js';
import { applyPicoExtractResult } from '../../utils/applyPicoExtract.js';

export function CollaborativePrompt({ stepId, variant = 'main' }) {
  const {
    state,
    setStudyType,
    updateField,
    updatePico,
    updateTherapeuticArea,
    updateStep3Answer,
    setCollaborativeIndex
  } = useProposal();

  const isSidebar = variant === 'sidebar';
  const sectionIndex = state.collaborativeSectionIndex[stepId] ?? 0;
  const sections = getSectionsForStep(stepId, state.designTemplate);
  const current = getCurrentSection(stepId, sectionIndex, state.designTemplate);

  const [loading, setLoading] = useState(false);
  const [question, setQuestion] = useState('');
  const [options, setOptions] = useState([]);
  const [otherText, setOtherText] = useState('');
  const [error, setError] = useState('');

  const loadPrompt = useCallback(async () => {
    if (!current?.section || state.aiMode !== 'collaborative') return;
    setLoading(true);
    setError('');
    try {
      const data = await fetchCollaborativePrompt(stepId, current.section, {
        studyType: state.studyType,
        rawIdea: state.rawIdea,
        pico: state.pico,
        gapStatement: state.gapStatement,
        outcomes: state.outcomes
      });
      setQuestion(data.question);
      setOptions(data.options || []);
    } catch (err) {
      setError(err.message || 'Failed to load recommendations.');
    } finally {
      setLoading(false);
    }
  }, [
    current?.section,
    stepId,
    state.aiMode,
    state.studyType,
    state.rawIdea,
    state.pico,
    state.gapStatement,
    state.outcomes
  ]);

  useEffect(() => {
    if (state.aiMode === 'collaborative' && sections.length > 0) {
      loadPrompt();
    }
  }, [state.aiMode, stepId, sectionIndex, sections.length, loadPrompt]);

  if (state.aiMode !== 'collaborative' || !sections.length) return null;

  if (sectionIndex >= sections.length) {
    return (
      <div
        className={`rounded border px-2 py-2 text-xs ${isSidebar ? '' : 'mb-4'}`}
        style={{
          background: 'var(--tnx-sidebar-active-bg)',
          borderColor: 'var(--tnx-sidebar-active-border)',
          color: 'var(--tnx-sidebar-active-text)'
        }}
      >
        Recommendations complete for this step.
      </div>
    );
  }

  async function handleSelect(option) {
    if (!current?.section) return;
    applyCollaborativeAnswer(current.section, option.value, {
      setStudyType,
      updateField,
      updatePico,
      updateStep3Answer
    });

    if (stepId === 2 && current.section.key === 'rawIdea' && option.value.trim()) {
      try {
        const { data } = await axios.post('/api/pico/extract', {
          studyType: state.studyType,
          therapeuticArea: state.therapeuticArea,
          rawIdea: option.value
        });
        applyPicoExtractResult(data, { updatePico, updateTherapeuticArea });
      } catch {
        // user can extract manually
      }
    }

    setCollaborativeIndex(stepId, sectionIndex + 1);
    setOtherText('');
  }

  function handleOtherSubmit() {
    if (!otherText.trim() || !current?.section) return;
    handleSelect({ value: otherText.trim() });
  }

  return (
    <div
      className={isSidebar ? 'max-h-64 overflow-y-auto' : 'mb-6 rounded-lg border p-4'}
      style={
        isSidebar
          ? undefined
          : { background: 'var(--tnx-surface)', borderColor: 'var(--tnx-border)' }
      }
    >
      <div
        className="mb-2 text-[10px] font-medium uppercase tracking-wide"
        style={{ color: 'var(--tnx-text-muted)' }}
      >
        AI Recommendations · {sectionIndex + 1}/{sections.length}
      </div>

      {loading ? (
        <div
          className="flex items-center gap-2 py-2 text-xs"
          style={{ color: 'var(--tnx-text-secondary)' }}
        >
          <Loader2 size={14} className="animate-spin" />
          Loading…
        </div>
      ) : (
        <>
          <p className="mb-2 text-xs font-medium leading-snug">
            {question || current?.section?.label}
          </p>
          {error ? (
            <p className="mb-2 text-xs" style={{ color: 'var(--tnx-danger-text)' }}>
              {error}
            </p>
          ) : null}
          <div className="mb-2 flex flex-col gap-1.5">
            {options.map((option) => (
              <button
                key={option.id}
                type="button"
                className="rounded border px-2 py-2 text-left text-xs transition-colors hover:opacity-90"
                style={{
                  borderColor: option.recommended
                    ? 'var(--tnx-sidebar-active-border)'
                    : 'var(--tnx-border)',
                  background: option.recommended
                    ? 'var(--tnx-sidebar-active-bg)'
                    : 'var(--tnx-neutral-bg)',
                  color: option.recommended
                    ? 'var(--tnx-sidebar-active-text)'
                    : 'var(--tnx-text-secondary)'
                }}
                onClick={() => handleSelect(option)}
              >
                <span className="font-medium">{option.label}</span>
                <span className="mt-0.5 block text-[10px] leading-snug opacity-80">
                  {String(option.value).slice(0, isSidebar ? 60 : 80)}
                  {String(option.value).length > (isSidebar ? 60 : 80) ? '…' : ''}
                </span>
              </button>
            ))}
          </div>
          <div className="flex flex-col gap-1.5">
            <input
              type="text"
              className="w-full rounded border px-2 py-1.5 text-xs"
              style={{ borderColor: 'var(--tnx-border)' }}
              placeholder="Other…"
              value={otherText}
              onChange={(e) => setOtherText(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleOtherSubmit()}
            />
            <button
              type="button"
              className="rounded border px-2 py-1.5 text-xs font-medium disabled:opacity-50"
              style={{
                background: 'var(--tnx-yellow-light)',
                borderColor: 'var(--tnx-warn-border)',
                color: 'var(--tnx-warn-text)'
              }}
              disabled={!otherText.trim()}
              onClick={handleOtherSubmit}
            >
              Submit other
            </button>
          </div>
        </>
      )}
    </div>
  );
}
