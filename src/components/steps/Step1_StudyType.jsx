import { useProposal } from '../../context/ProposalContext.jsx';
import { STUDY_TYPES } from '../../data/studyTypes.js';
import { StepGate } from '../shared/StepGate.jsx';

export function Step1_StudyType() {
  const { state, setStudyType, markStepComplete, setActiveStep, canAdvance } = useProposal();

  function handleContinue() {
    if (!canAdvance(1)) return;
    markStepComplete(1, 'Study type selected');
    setActiveStep(2);
  }

  return (
    <div>
      <h2 className="mb-1 text-lg font-semibold">Study Type Selection</h2>
      <p className="mb-6 text-sm" style={{ color: 'var(--tnx-text-secondary)' }}>
        Load a design template that configures the entire downstream workflow.
      </p>

      <StepGate canAdvance={canAdvance(1)} message="Select a study type to continue.">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {STUDY_TYPES.map((type) => {
            const selected = state.studyType === type.id;
            const disabled = type.comingSoon;

            return (
              <button
                key={type.id}
                type="button"
                disabled={disabled}
                className="relative rounded-lg border-2 p-4 text-left transition-shadow"
                style={{
                  borderColor: selected ? 'var(--tnx-teal)' : 'var(--tnx-border)',
                  background: 'var(--tnx-surface)',
                  opacity: disabled ? 0.6 : 1,
                  cursor: disabled ? 'not-allowed' : 'pointer',
                  boxShadow: selected ? '0 0 0 1px var(--tnx-teal)' : 'none'
                }}
                onClick={() => !disabled && setStudyType(type.id)}
              >
                {disabled ? (
                  <span
                    className="absolute right-2 top-2 rounded px-2 py-0.5 text-xs font-medium"
                    style={{ background: 'var(--tnx-neutral-bg)', color: 'var(--tnx-text-muted)' }}
                  >
                    Coming soon
                  </span>
                ) : null}
                <h3 className="mb-1 font-semibold">{type.name}</h3>
                <p className="mb-3 text-xs" style={{ color: 'var(--tnx-text-secondary)' }}>
                  {type.description}
                </p>
                <div className="space-y-1 text-xs" style={{ color: 'var(--tnx-text-secondary)' }}>
                  <div>
                    <span style={{ color: 'var(--tnx-text-teal)' }}>{type.trinetxFunction}</span>
                  </div>
                  <div>PSM: {type.psmRequired ? 'Required' : 'Not required'}</div>
                  <div>Default stat: {type.defaultStatistic}</div>
                </div>
              </button>
            );
          })}
        </div>

        {state.studyType ? (
          <div className="mt-6">
            <button
              type="button"
              className="rounded px-6 py-2 text-sm font-semibold text-white"
              style={{ background: 'var(--tnx-blue)' }}
              onClick={handleContinue}
            >
              Continue
            </button>
          </div>
        ) : null}
      </StepGate>
    </div>
  );
}
