import { Loader2, Plus, Sparkles, Trash2 } from 'lucide-react';
import { useState } from 'react';
import axios from 'axios';
import { useProposal } from '../../context/ProposalContext.jsx';
import { CodeChip } from '../shared/CodeChip.jsx';
import { StepGate } from '../shared/StepGate.jsx';

export function Step3_Questions() {
  const { state, updateStep3Answer, updateField, markStepComplete, setActiveStep, canAdvance } =
    useProposal();
  const [suggesting, setSuggesting] = useState(null);
  const [suggestions, setSuggestions] = useState({});

  const questions = state.designTemplate?.step3Questions || [];

  async function suggestCodes(fieldType, questionId) {
    setSuggesting(questionId);
    try {
      const { data } = await axios.post('/api/codes/suggest', {
        fieldType,
        description: state.step3Answers[questionId] || '',
        pico: state.pico
      });
      setSuggestions((prev) => ({ ...prev, [questionId]: data.suggestions || [] }));
    } catch {
      setSuggestions((prev) => ({ ...prev, [questionId]: [] }));
    } finally {
      setSuggesting(null);
    }
  }

  function addListItem(field, value) {
    if (!value.trim()) return;
    updateField(field, [...state[field], value.trim()]);
  }

  function removeListItem(field, index) {
    updateField(
      field,
      state[field].filter((_, i) => i !== index)
    );
  }

  function handleContinue() {
    if (!canAdvance(3)) return;
    markStepComplete(3, 'Cohort builder complete');
    setActiveStep(4);
  }

  return (
    <div>
      <h2 className="mb-1 text-lg font-semibold">Collaborative Cohort Builder</h2>
      <p className="mb-6 text-sm" style={{ color: 'var(--tnx-text-secondary)' }}>
        Answer template-specific questions to populate your cohort definition.
      </p>

      <div className="space-y-4">
        {questions.map((question) => (
          <div
            key={question.id}
            className="rounded-lg border p-4"
            style={{ background: 'var(--tnx-surface)', borderColor: 'var(--tnx-border)' }}
          >
            <label className="mb-2 block text-sm font-medium">{question.label}</label>
            <textarea
              className="mb-2 w-full rounded border p-2 text-sm"
              style={{ borderColor: 'var(--tnx-border)' }}
              rows={2}
              value={state.step3Answers[question.id] || ''}
              onChange={(e) => updateStep3Answer(question.id, e.target.value)}
            />
            <button
              type="button"
              className="flex items-center gap-1 rounded px-3 py-1 text-xs font-medium text-white"
              style={{ background: 'var(--tnx-blue)' }}
              disabled={suggesting === question.id}
              onClick={() => suggestCodes('exposure', question.id)}
            >
              {suggesting === question.id ? (
                <Loader2 size={12} className="animate-spin" />
              ) : (
                <Sparkles size={12} />
              )}
              Suggest codes
            </button>
            {(suggestions[question.id] || []).map((chip, i) => (
              <CodeChip
                key={i}
                system={chip.system}
                code={chip.code}
                label={chip.label}
                showOr={i > 0}
              />
            ))}
          </div>
        ))}

        <ListSection
          title="Inclusion criteria (min 2)"
          items={state.step3Inclusion}
          onAdd={(v) => addListItem('step3Inclusion', v)}
          onRemove={(i) => removeListItem('step3Inclusion', i)}
        />
        <ListSection
          title="Exclusion criteria (min 2)"
          items={state.step3Exclusion}
          onAdd={(v) => addListItem('step3Exclusion', v)}
          onRemove={(i) => removeListItem('step3Exclusion', i)}
        />
        <ListSection
          title="PSM covariates (min 4)"
          items={state.step3PsmCovariates}
          onAdd={(v) => addListItem('step3PsmCovariates', v)}
          onRemove={(i) => removeListItem('step3PsmCovariates', i)}
        />
      </div>

      <StepGate
        canAdvance={canAdvance(3)}
        message="Answer all questions and meet inclusion/exclusion/PSM minimums."
      >
        <button
          type="button"
          className="mt-6 rounded px-6 py-2 text-sm font-semibold text-white disabled:opacity-50"
          style={{ background: 'var(--tnx-blue)' }}
          disabled={!canAdvance(3)}
          onClick={handleContinue}
        >
          Continue
        </button>
      </StepGate>
    </div>
  );
}

function ListSection({ title, items, onAdd, onRemove }) {
  const [input, setInput] = useState('');

  return (
    <div
      className="rounded-lg border p-4"
      style={{ background: 'var(--tnx-surface)', borderColor: 'var(--tnx-border)' }}
    >
      <h3 className="mb-3 text-sm font-semibold">{title}</h3>
      <ul className="mb-3 space-y-1">
        {items.map((item, i) => (
          <li key={i} className="flex items-center justify-between text-sm">
            <span>{item}</span>
            <button type="button" onClick={() => onRemove(i)}>
              <Trash2 size={14} style={{ color: 'var(--tnx-danger-text)' }} />
            </button>
          </li>
        ))}
      </ul>
      <div className="flex gap-2">
        <input
          className="flex-1 rounded border px-3 py-1.5 text-sm"
          style={{ borderColor: 'var(--tnx-border)' }}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Add item..."
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              onAdd(input);
              setInput('');
            }
          }}
        />
        <button
          type="button"
          className="rounded px-3 py-1.5 text-white"
          style={{ background: 'var(--tnx-blue)' }}
          onClick={() => {
            onAdd(input);
            setInput('');
          }}
        >
          <Plus size={16} />
        </button>
      </div>
    </div>
  );
}
