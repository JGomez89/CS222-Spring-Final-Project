import { ChevronRight, Info, Loader2 } from 'lucide-react';
import { THERAPEUTIC_AREAS } from '../../../data/therapeuticAreas.js';
import { STUDY_TYPES } from '../../../data/studyTypes.js';

export function ProjectSetupFocus({
  studyTypeId,
  therapeuticArea,
  rawIdea,
  readyToConfirm,
  confirming,
  onStudyTypeSelect,
  onTherapeuticAreaChange,
  onRawIdeaChange,
  onConfirm
}) {
  return (
    <div className="tnx-reveal w-full max-w-xl space-y-4">
      <section className="tnx-focus-tile">
        <h2 className="text-[13px] font-medium" style={{ color: 'var(--tnx-text-primary)' }}>
          Study setup
        </h2>
        <p className="mt-1 text-[11px] leading-relaxed" style={{ color: 'var(--tnx-text-secondary)' }}>
          Choose your study type and therapeutic area.
        </p>

        <div className="mt-4">
          <h3 className="mb-3 text-[12px] font-medium">Study type</h3>
          <div className="grid gap-2 sm:grid-cols-2">
            {STUDY_TYPES.map((type) => (
              <button
                key={type.id}
                type="button"
                onClick={() => onStudyTypeSelect(type.id)}
                className="rounded border p-2.5 text-left"
                style={{
                  borderColor: studyTypeId === type.id ? 'var(--tnx-blue)' : 'var(--tnx-border)',
                  background: studyTypeId === type.id ? 'var(--tnx-blue-light)' : 'var(--tnx-surface)'
                }}
              >
                <p className="text-[11px] font-medium">{type.name}</p>
                <p className="mt-0.5 text-[10px]" style={{ color: 'var(--tnx-text-muted)' }}>
                  {type.trinetxFunction} · PSM {type.psmRequired ? 'required' : 'optional'}
                </p>
              </button>
            ))}
          </div>
        </div>

        <div className="mt-5 border-t pt-5" style={{ borderColor: 'var(--tnx-border-light)' }}>
          <h3 className="mb-3 text-[12px] font-medium">Therapeutic area</h3>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-[10px] font-medium" style={{ color: 'var(--tnx-text-secondary)' }}>
                Primary (required)
              </label>
              <select
                value={therapeuticArea.primary || ''}
                onChange={(e) => onTherapeuticAreaChange({ primary: e.target.value })}
                className="w-full rounded border px-3 py-2 text-[12px]"
                style={{ borderColor: 'var(--tnx-border)' }}
              >
                <option value="">Select…</option>
                {THERAPEUTIC_AREAS.map((area) => (
                  <option key={area} value={area}>
                    {area}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-[10px] font-medium" style={{ color: 'var(--tnx-text-secondary)' }}>
                Secondary (optional)
              </label>
              <select
                value={therapeuticArea.secondary || ''}
                onChange={(e) => onTherapeuticAreaChange({ secondary: e.target.value })}
                className="w-full rounded border px-3 py-2 text-[12px]"
                style={{ borderColor: 'var(--tnx-border)' }}
              >
                <option value="">None</option>
                {THERAPEUTIC_AREAS.filter((a) => a !== therapeuticArea.primary).map((area) => (
                  <option key={area} value={area}>
                    {area}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>
      </section>

      <section className="tnx-focus-tile">
        <h2 className="text-[13px] font-medium" style={{ color: 'var(--tnx-text-primary)' }}>
          Your project idea
        </h2>
        <p className="mt-1 text-[11px] leading-relaxed" style={{ color: 'var(--tnx-text-secondary)' }}>
          Describe your study in plain language.
        </p>
        <textarea
          value={rawIdea}
          onChange={(e) => onRawIdeaChange(e.target.value)}
          placeholder="Paste or describe your study idea — e.g. whether GLP-1 agonists reduce MACE vs DPP-4 inhibitors in adults with type 2 diabetes…"
          rows={5}
          className="mt-4 w-full rounded border px-3 py-2 text-[12px] leading-relaxed"
          style={{ borderColor: 'var(--tnx-border)' }}
        />
      </section>

      {readyToConfirm && (
        <div className="tnx-reveal space-y-3">
          <div
            className="flex items-start gap-2 rounded border px-3 py-2.5 text-[11px] leading-relaxed"
            style={{
              borderColor: 'var(--tnx-warn-border)',
              background: 'var(--tnx-warn-bg)',
              color: 'var(--tnx-warn-text)'
            }}
          >
            <Info size={14} className="mt-0.5 shrink-0" />
            <span>
              Once you continue, your <strong>study type</strong> and <strong>therapeutic area</strong> will be
              locked and cannot be changed.
            </span>
          </div>
          <button
            type="button"
            onClick={onConfirm}
            disabled={confirming}
            className="inline-flex w-full items-center justify-center gap-2 rounded px-4 py-2.5 text-[12px] font-medium disabled:opacity-50"
            style={{ background: 'var(--tnx-blue)', color: 'var(--tnx-blue-text)' }}
          >
            {confirming ? <Loader2 size={14} className="animate-spin" /> : null}
            Continue to workspace
            {!confirming && <ChevronRight size={14} />}
          </button>
        </div>
      )}
    </div>
  );
}
