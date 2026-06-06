export function buildFallbackOptions(stepId, sectionKey, state) {
  if (stepId === 1 && sectionKey === 'studyType') {
    return [
      { id: 'recommend', label: 'Recommend', value: 'tte', recommended: true },
      { id: 'ce', label: 'Comparative Effectiveness', value: 'ce', recommended: false },
      { id: 'da', label: 'Disease Association', value: 'da', recommended: false },
      { id: 'de', label: 'Descriptive Epidemiology', value: 'de', recommended: false }
    ];
  }

  if (stepId === 2 && sectionKey === 'rawIdea') {
    const idea =
      state.rawIdea ||
      'Compare GLP-1 receptor agonists versus DPP-4 inhibitors for cardiovascular outcomes in adults with type 2 diabetes using TriNetX EHR data.';
    return [
      { id: 'recommend', label: 'Recommend', value: idea, recommended: true },
      {
        id: 'safety',
        label: 'Drug safety angle',
        value: 'Assess hospitalization risk for SGLT2 inhibitors versus sulfonylureas in older adults with heart failure.',
        recommended: false
      },
      {
        id: 'rare',
        label: 'Rare disease focus',
        value: 'Characterize treatment patterns and comorbidity burden in adults with pulmonary arterial hypertension.',
        recommended: false
      },
      {
        id: 'assoc',
        label: 'Risk factor association',
        value: 'Evaluate whether chronic kidney disease stage 3+ is associated with major adverse cardiovascular events after statin initiation.',
        recommended: false
      }
    ];
  }

  if (stepId === 2 && state.pico) {
    const current = state.pico[sectionKey] || '';
    return [
      { id: 'recommend', label: 'Recommend', value: current || `Suggested ${sectionKey}`, recommended: true },
      { id: 'alt1', label: 'Broader population', value: `Adults with related comorbidities — ${sectionKey}`, recommended: false },
      { id: 'alt2', label: 'Narrower cohort', value: `New users aged 40-75 — ${sectionKey}`, recommended: false },
      { id: 'alt3', label: 'Alternative framing', value: `EHR-identified cohort with washout — ${sectionKey}`, recommended: false }
    ];
  }

  if (stepId === 4) {
    const gap = state.gapStatement || 'Prior studies overlap on population and exposure; this study adds a distinct comparator and hard outcome window.';
    return [
      { id: 'recommend', label: 'Recommend', value: gap, recommended: true },
      { id: 'comp', label: 'Emphasize comparator', value: `${gap} Focus differentiation on active comparator choice.`, recommended: false },
      { id: 'outcome', label: 'Emphasize outcome', value: `${gap} Focus differentiation on outcome definition and follow-up.`, recommended: false },
      { id: 'pop', label: 'Emphasize population', value: `${gap} Focus differentiation on population inclusion criteria.`, recommended: false }
    ];
  }

  if (stepId === 6 && sectionKey === 'indexEvent') {
    return [
      { id: 'recommend', label: 'Recommend', value: 'First prescription fill date after washout', recommended: true },
      { id: 'diag', label: 'Diagnosis date', value: 'Date of incident diagnosis code', recommended: false },
      { id: 'proc', label: 'Procedure date', value: 'Date of qualifying procedure', recommended: false },
      { id: 'enc', label: 'Encounter anchor', value: 'First qualifying outpatient encounter with exposure order', recommended: false }
    ];
  }

  if (stepId === 6 && sectionKey === 'comparatorType') {
    return [
      { id: 'recommend', label: 'Recommend', value: 'active', recommended: true },
      { id: 'alt', label: 'Alternative active drug', value: 'active_alt', recommended: false },
      { id: 'class', label: 'Class-based comparator', value: 'class', recommended: false },
      { id: 'dose', label: 'Dose-matched comparator', value: 'dose_matched', recommended: false }
    ];
  }

  if (stepId === 6 && sectionKey === 'primaryOutcome') {
    const outcome = state.pico?.outcome || state.outcomes?.primary?.description || 'Major adverse cardiovascular event';
    return [
      { id: 'recommend', label: 'Recommend', value: outcome, recommended: true },
      { id: 'hosp', label: 'Hospitalization', value: 'All-cause hospitalization', recommended: false },
      { id: 'mort', label: 'Mortality', value: 'All-cause mortality', recommended: false },
      { id: 'comp', label: 'Composite MACE', value: 'Composite MACE (MI, stroke, CV death)', recommended: false }
    ];
  }

  return [
    { id: 'recommend', label: 'Recommend', value: 'yes', recommended: true },
    { id: 'edit', label: 'Needs minor edits', value: 'edit', recommended: false },
    { id: 'revise', label: 'Revise substantially', value: 'revise', recommended: false },
    { id: 'skip', label: 'Skip for now', value: 'skip', recommended: false }
  ];
}

export function buildFallbackQuestion(_stepId, section) {
  return section?.label || 'What would you like to do for this section?';
}
