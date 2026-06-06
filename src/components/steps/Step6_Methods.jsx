import { Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { useProposal } from '../../context/ProposalContext.jsx';
import { CodeChip } from '../shared/CodeChip.jsx';
import { StepGate } from '../shared/StepGate.jsx';

export function Step6_Methods() {
  const { state, updateField, markStepComplete, setActiveStep, canAdvance } = useProposal();

  function updateCohort(side, field, value) {
    updateField(side, { ...state[side], [field]: value });
  }

  function addCode(side, code) {
    if (!code.code?.trim()) return;
    updateCohort(side, 'codes', [...state[side].codes, code]);
  }

  function handleContinue() {
    if (!canAdvance(6)) return;
    markStepComplete(6, 'Methods defined');
    setActiveStep(7);
  }

  const psmRequired = state.designTemplate?.psmRequired;

  return (
    <div>
      <h2 className="mb-1 text-lg font-semibold">Cohort & Methods Definition</h2>
      <p className="mb-6 text-sm" style={{ color: 'var(--tnx-text-secondary)' }}>
        Finalize cohort structure, index event, comparator type, and outcomes.
      </p>

      <div className="space-y-6">
        <CohortSection
          title="Cohort A (Exposed)"
          headerColor="var(--tnx-cohort-one)"
          bodyColor="var(--tnx-cohort-one-light)"
          cohort={state.cohortA}
          onUpdate={(field, value) => updateCohort('cohortA', field, value)}
          onAddCode={(code) => addCode('cohortA', code)}
        />

        {psmRequired ? (
          <CohortSection
            title="Cohort B (Comparator)"
            headerColor="var(--tnx-cohort-two)"
            bodyColor="var(--tnx-cohort-two-light)"
            cohort={state.cohortB}
            onUpdate={(field, value) => updateCohort('cohortB', field, value)}
            onAddCode={(code) => addCode('cohortB', code)}
          />
        ) : null}

        {psmRequired ? (
          <div
            className="rounded-lg border p-4"
            style={{ background: 'var(--tnx-surface)', borderColor: 'var(--tnx-border)' }}
          >
            <h3 className="mb-3 font-semibold">Comparator type</h3>
            <div className="flex gap-4">
              {['active', 'nonuser'].map((type) => (
                <label key={type} className="flex items-center gap-2 text-sm">
                  <input
                    type="radio"
                    name="comparatorType"
                    checked={state.comparatorType === type}
                    onChange={() => updateField('comparatorType', type)}
                  />
                  {type === 'active' ? 'Active drug comparator' : 'Non-users'}
                </label>
              ))}
            </div>
            {state.comparatorType === 'nonuser' ? (
              <p
                className="mt-2 rounded border px-3 py-2 text-xs"
                style={{ background: 'var(--tnx-warn-bg)', borderColor: 'var(--tnx-warn-border)' }}
              >
                Non-user comparators are vulnerable to confounding by indication. Active comparator
                strongly preferred.
              </p>
            ) : null}
          </div>
        ) : (
          <input type="hidden" />
        )}

        <div
          className="rounded-lg border p-4"
          style={{ background: 'var(--tnx-surface)', borderColor: 'var(--tnx-border)' }}
        >
          <h3 className="mb-3 font-semibold">Index Event</h3>
          <div className="grid gap-3 md:grid-cols-2">
            <label className="text-sm">
              Description
              <input
                className="mt-1 w-full rounded border px-3 py-2"
                style={{ borderColor: 'var(--tnx-border)' }}
                value={state.indexEvent.description}
                onChange={(e) =>
                  updateField('indexEvent', { ...state.indexEvent, description: e.target.value })
                }
              />
            </label>
            <label className="text-sm">
              Code
              <input
                className="mt-1 w-full rounded border px-3 py-2 mono"
                style={{ borderColor: 'var(--tnx-border)' }}
                value={state.indexEvent.code}
                onChange={(e) =>
                  updateField('indexEvent', { ...state.indexEvent, code: e.target.value })
                }
              />
            </label>
            <label className="text-sm md:col-span-2">
              Time zero definition
              <input
                className="mt-1 w-full rounded border px-3 py-2"
                style={{ borderColor: 'var(--tnx-border)' }}
                value={state.indexEvent.timeZero}
                onChange={(e) =>
                  updateField('indexEvent', { ...state.indexEvent, timeZero: e.target.value })
                }
                placeholder="Date of first prescription fill / diagnosis date / procedure date"
              />
            </label>
            {state.designTemplate?.newUserDesignRequired ? (
              <label className="text-sm">
                Washout window (months prior to index)
                <input
                  type="number"
                  className="mt-1 w-full rounded border px-3 py-2"
                  style={{ borderColor: 'var(--tnx-border)' }}
                  value={state.washoutMonths ?? ''}
                  onChange={(e) => updateField('washoutMonths', Number(e.target.value) || null)}
                />
              </label>
            ) : null}
          </div>
        </div>

        <div
          className="rounded-lg border p-4"
          style={{ background: 'var(--tnx-surface)', borderColor: 'var(--tnx-border)' }}
        >
          <h3 className="mb-3 font-semibold">Outcomes</h3>
          <label className="mb-3 block text-sm">
            Primary outcome description
            <input
              className="mt-1 w-full rounded border px-3 py-2"
              style={{ borderColor: 'var(--tnx-border)' }}
              value={state.outcomes.primary?.description || ''}
              onChange={(e) =>
                updateField('outcomes', {
                  ...state.outcomes,
                  primary: { ...state.outcomes.primary, description: e.target.value }
                })
              }
            />
          </label>
          <label className="mb-3 block text-sm">
            Primary outcome ICD-10 code
            <input
              className="mt-1 w-full rounded border px-3 py-2 mono"
              style={{ borderColor: 'var(--tnx-border)' }}
              value={state.outcomes.primary?.code || ''}
              onChange={(e) =>
                updateField('outcomes', {
                  ...state.outcomes,
                  primary: { ...state.outcomes.primary, code: e.target.value }
                })
              }
            />
          </label>
          <label className="mb-3 block text-sm">
            Statistical measure
            <select
              className="mt-1 w-full rounded border px-3 py-2"
              style={{ borderColor: 'var(--tnx-border)' }}
              value={state.statisticalMeasure || ''}
              onChange={(e) => updateField('statisticalMeasure', e.target.value)}
            >
              <option value="">Select...</option>
              <option value="Cox HR">Cox HR</option>
              <option value="Risk Ratio">Risk Ratio</option>
              <option value="Odds Ratio">Odds Ratio</option>
              <option value="Incidence Rate">Incidence Rate</option>
            </select>
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="text-sm">
              Follow-up start (days after index)
              <input
                type="number"
                className="mt-1 w-full rounded border px-3 py-2"
                style={{ borderColor: 'var(--tnx-border)' }}
                value={state.followUp.startDays}
                onChange={(e) =>
                  updateField('followUp', { ...state.followUp, startDays: Number(e.target.value) })
                }
              />
            </label>
            <label className="text-sm">
              Follow-up end (days after index)
              <input
                type="number"
                className="mt-1 w-full rounded border px-3 py-2"
                style={{ borderColor: 'var(--tnx-border)' }}
                value={state.followUp.endDays}
                onChange={(e) =>
                  updateField('followUp', { ...state.followUp, endDays: Number(e.target.value) })
                }
              />
            </label>
          </div>
        </div>

        {psmRequired ? (
          <ChipListSection
            title="PSM Covariates (min 4)"
            items={state.psmCovariates}
            onChange={(items) => updateField('psmCovariates', items)}
          />
        ) : null}
      </div>

      <StepGate
        canAdvance={canAdvance(6)}
        message="Set index event, primary outcome, comparator type, and PSM covariates if required."
      >
        <button
          type="button"
          className="mt-6 rounded px-6 py-2 text-sm font-semibold text-white disabled:opacity-50"
          style={{ background: 'var(--tnx-blue)' }}
          disabled={!canAdvance(6)}
          onClick={handleContinue}
        >
          Continue
        </button>
      </StepGate>
    </div>
  );
}

function CohortSection({ title, headerColor, bodyColor, cohort, onUpdate, onAddCode }) {
  const [codeInput, setCodeInput] = useState({ system: 'RxNorm', code: '', label: '' });

  return (
    <div className="overflow-hidden rounded-lg border" style={{ borderColor: 'var(--tnx-border)' }}>
      <div className="px-4 py-2 font-semibold text-white" style={{ background: headerColor }}>
        {title}
      </div>
      <div className="p-4" style={{ background: bodyColor }}>
        <label className="mb-3 block text-sm">
          Description
          <textarea
            className="mt-1 w-full rounded border p-2"
            style={{ borderColor: 'var(--tnx-border)', background: 'var(--tnx-surface)' }}
            rows={2}
            value={cohort.description}
            onChange={(e) => onUpdate('description', e.target.value)}
          />
        </label>
        <div className="mb-3">
          {cohort.codes.map((chip, i) => (
            <CodeChip key={i} system={chip.system} code={chip.code} label={chip.label} showOr={i > 0} />
          ))}
        </div>
        <div className="mb-3 flex gap-2">
          <select
            className="rounded border px-2 py-1 text-sm"
            style={{ borderColor: 'var(--tnx-border)' }}
            value={codeInput.system}
            onChange={(e) => setCodeInput({ ...codeInput, system: e.target.value })}
          >
            <option>RxNorm</option>
            <option>ICD-10-CM</option>
            <option>CPT</option>
            <option>LOINC</option>
            <option>ATC</option>
          </select>
          <input
            className="mono flex-1 rounded border px-2 py-1 text-sm"
            style={{ borderColor: 'var(--tnx-border)' }}
            placeholder="Code"
            value={codeInput.code}
            onChange={(e) => setCodeInput({ ...codeInput, code: e.target.value })}
          />
          <input
            className="flex-1 rounded border px-2 py-1 text-sm"
            style={{ borderColor: 'var(--tnx-border)' }}
            placeholder="Label"
            value={codeInput.label}
            onChange={(e) => setCodeInput({ ...codeInput, label: e.target.value })}
          />
          <button
            type="button"
            className="rounded px-3 text-white"
            style={{ background: 'var(--tnx-blue)' }}
            onClick={() => {
              onAddCode(codeInput);
              setCodeInput({ system: 'RxNorm', code: '', label: '' });
            }}
          >
            <Plus size={16} />
          </button>
        </div>
        <CriteriaList
          title="Inclusion criteria"
          items={cohort.inclusion}
          onChange={(items) => onUpdate('inclusion', items)}
        />
        <CriteriaList
          title="Exclusion criteria"
          items={cohort.exclusion}
          onChange={(items) => onUpdate('exclusion', items)}
        />
      </div>
    </div>
  );
}

function CriteriaList({ title, items, onChange }) {
  const [input, setInput] = useState('');
  return (
    <div className="mb-3">
      <div className="mb-1 text-sm font-medium">{title}</div>
      {items.map((item, i) => (
        <div key={i} className="flex items-center justify-between text-sm">
          <span>{item}</span>
          <button type="button" onClick={() => onChange(items.filter((_, j) => j !== i))}>
            <Trash2 size={12} />
          </button>
        </div>
      ))}
      <div className="mt-1 flex gap-1">
        <input
          className="flex-1 rounded border px-2 py-1 text-sm"
          style={{ borderColor: 'var(--tnx-border)', background: 'var(--tnx-surface)' }}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && input.trim()) {
              onChange([...items, input.trim()]);
              setInput('');
            }
          }}
        />
        <button
          type="button"
          className="rounded px-2 text-white"
          style={{ background: 'var(--tnx-blue)' }}
          onClick={() => {
            if (input.trim()) {
              onChange([...items, input.trim()]);
              setInput('');
            }
          }}
        >
          <Plus size={14} />
        </button>
      </div>
    </div>
  );
}

function ChipListSection({ title, items, onChange }) {
  const [input, setInput] = useState('');
  return (
    <div
      className="rounded-lg border p-4"
      style={{ background: 'var(--tnx-surface)', borderColor: 'var(--tnx-border)' }}
    >
      <h3 className="mb-3 font-semibold">{title}</h3>
      <div className="mb-3 flex flex-wrap gap-2">
        {items.map((item, i) => (
          <span
            key={i}
            className="flex items-center gap-1 rounded px-2 py-1 text-sm"
            style={{ background: 'var(--tnx-blue-light)', color: 'var(--tnx-blue)' }}
          >
            {item.name || item}
            <button type="button" onClick={() => onChange(items.filter((_, j) => j !== i))}>
              <Trash2 size={12} />
            </button>
          </span>
        ))}
      </div>
      <div className="flex gap-2">
        <input
          className="flex-1 rounded border px-3 py-2 text-sm"
          style={{ borderColor: 'var(--tnx-border)' }}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Covariate name..."
          onKeyDown={(e) => {
            if (e.key === 'Enter' && input.trim()) {
              onChange([...items, { name: input.trim(), codeType: 'Demographics' }]);
              setInput('');
            }
          }}
        />
        <button
          type="button"
          className="rounded px-3 text-white"
          style={{ background: 'var(--tnx-blue)' }}
          onClick={() => {
            if (input.trim()) {
              onChange([...items, { name: input.trim(), codeType: 'Demographics' }]);
              setInput('');
            }
          }}
        >
          <Plus size={16} />
        </button>
      </div>
    </div>
  );
}
