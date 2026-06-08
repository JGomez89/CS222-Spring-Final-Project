import { Loader2 } from 'lucide-react';
import { useState } from 'react';
import { useProposal } from '../../../context/ProposalContext.jsx';
import { ToolShell } from '../../shared/ToolShell.jsx';
import { MeasurabilityMatrix } from '../../shared/MeasurabilityMatrix.jsx';
import { apiClient } from '../../../utils/api.js';

const DDPML = ['Demographics', 'Diagnoses', 'Procedures', 'Medications', 'Labs'];

function CriteriaList({ label, items, onChange }) {
  const add = () => onChange([...items, { text: '', category: 'Diagnoses' }]);
  const update = (i, patch) => {
    const next = [...items];
    next[i] = { ...next[i], ...patch };
    onChange(next);
  };
  return (
    <div className="mb-4">
      <p className="mb-2 text-[11px] font-medium">{label}</p>
      {items.map((item, i) => (
        <div key={i} className="mb-2 flex gap-2">
          <select value={item.category} onChange={(e) => update(i, { category: e.target.value })} className="rounded border px-2 text-[10px]" style={{ borderColor: 'var(--tnx-border)' }}>
            {DDPML.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
          <input value={item.text} onChange={(e) => update(i, { text: e.target.value })} className="flex-1 rounded border px-2 py-1 text-[11px]" style={{ borderColor: 'var(--tnx-border)' }} />
        </div>
      ))}
      <button type="button" onClick={add} className="text-[10px] underline" style={{ color: 'var(--tnx-text-link)' }}>+ Add row</button>
    </div>
  );
}

export function CohortDefinitionBuilder() {
  const { state, updateField } = useProposal();
  const [loading, setLoading] = useState(false);

  const pico = state.pico;

  const suggest = async () => {
    setLoading(true);
    try {
      const result = await apiClient.suggestCohort({
        pico,
        studyType: state.studyType,
        therapeuticArea: state.therapeuticArea,
        designTemplate: state.designTemplate
      });
      updateField('cohortA', {
        ...state.cohortA,
        inclusion: (result.inclusionSuggestions || []).map((text) => ({ text, category: 'Diagnoses' })),
        exclusion: (result.exclusionSuggestions || []).map((text) => ({ text, category: 'Diagnoses' }))
      });
    } finally {
      setLoading(false);
    }
  };

  const runLightMeasurability = async () => {
    const variables = [
      { name: pico.exposure, category: 'exposure' },
      { name: pico.comparator, category: 'comparator' },
      { name: pico.outcome, category: 'outcome' }
    ].filter((v) => v.name);
    if (!variables.length) return;
    const result = await apiClient.assessMeasurability({ variables, studyType: state.studyType });
    updateField('measurability', result.assessments || []);
  };

  return (
    <ToolShell title="Cohort Definition Builder" description="Plain-language inclusion/exclusion using DDPML. No ICD codes here — those belong in Phase 4.">
      <button type="button" onClick={suggest} disabled={loading} className="mb-4 rounded px-3 py-2 text-[12px] font-medium" style={{ background: 'var(--tnx-blue)', color: 'var(--tnx-blue-text)' }}>
        {loading ? <Loader2 size={14} className="animate-spin" /> : 'Suggest criteria'}
      </button>
      <div className="mb-3">
        <label className="mb-1 block text-[11px] font-medium">Cohort A (Exposed) description</label>
        <input value={state.cohortA?.description || ''} onChange={(e) => updateField('cohortA', { ...state.cohortA, description: e.target.value })} className="w-full rounded border px-3 py-2 text-[12px]" style={{ borderColor: 'var(--tnx-border)' }} />
      </div>
      <CriteriaList label="Cohort A inclusion" items={state.cohortA?.inclusion || []} onChange={(inclusion) => updateField('cohortA', { ...state.cohortA, inclusion })} />
      <CriteriaList label="Cohort A exclusion" items={state.cohortA?.exclusion || []} onChange={(exclusion) => updateField('cohortA', { ...state.cohortA, exclusion })} />
      <div className="mb-3">
        <label className="mb-1 block text-[11px] font-medium">Cohort B (Comparator) description</label>
        <input value={state.cohortB?.description || ''} onChange={(e) => updateField('cohortB', { ...state.cohortB, description: e.target.value })} className="w-full rounded border px-3 py-2 text-[12px]" style={{ borderColor: 'var(--tnx-border)' }} />
      </div>
      <div className="mb-3">
        <label className="mb-1 block text-[11px] font-medium">Comparator type</label>
        <select value={state.cohortB?.comparatorType || ''} onChange={(e) => updateField('cohortB', { ...state.cohortB, comparatorType: e.target.value })} className="w-full rounded border px-3 py-2 text-[12px]" style={{ borderColor: 'var(--tnx-border)' }}>
          <option value="">Select…</option>
          <option value="active">Active drug comparator</option>
          <option value="non-user">Non-users (confounding-by-indication warning)</option>
        </select>
      </div>
      <CriteriaList label="Cohort B inclusion" items={state.cohortB?.inclusion || []} onChange={(inclusion) => updateField('cohortB', { ...state.cohortB, inclusion })} />
      <CriteriaList label="Cohort B exclusion" items={state.cohortB?.exclusion || []} onChange={(exclusion) => updateField('cohortB', { ...state.cohortB, exclusion })} />
      <button type="button" onClick={runLightMeasurability} className="mt-2 text-[11px] underline" style={{ color: 'var(--tnx-text-link)' }}>Run lightweight measurability check</button>
      {state.measurability?.length > 0 && (
        <div className="mt-4">
          <MeasurabilityMatrix rows={state.measurability} compact />
        </div>
      )}
    </ToolShell>
  );
}
