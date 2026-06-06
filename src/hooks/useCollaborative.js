import axios from 'axios';
import { getSectionsForStep } from '../data/collaborativeSections.js';

export function applyCollaborativeAnswer(section, value, helpers) {
  const { setStudyType, updateField, updatePico, updateStep3Answer } = helpers;

  switch (section.fieldType) {
    case 'studyType':
      setStudyType(value);
      break;
    case 'rawIdea':
      updateField('rawIdea', value);
      break;
    case 'pico':
      updatePico({ [section.picoField]: value });
      break;
    case 'step3Answer':
      updateStep3Answer(section.questionId, value);
      break;
    case 'gapStatement':
      updateField('gapStatement', value);
      break;
    case 'indexEvent':
      updateField('indexEvent', {
        description: value,
        code: '',
        timeZero: value
      });
      break;
    case 'comparatorType':
      updateField('comparatorType', value === 'active_alt' ? 'active' : value);
      break;
    case 'primaryOutcome':
      updateField('outcomes', {
        primary: { description: value, code: '' },
        secondary: []
      });
      break;
    default:
      break;
  }
}

export async function fetchCollaborativePrompt(stepId, section, stateSnapshot) {
  const { data } = await axios.post('/api/collaborative/ask', {
    stepId,
    sectionKey: section.key,
    sectionLabel: section.label,
    stateSnapshot
  });
  return data;
}

export function getCurrentSection(stepId, sectionIndex, designTemplate) {
  const sections = getSectionsForStep(stepId, designTemplate);
  if (!sections.length) return null;
  const idx = Math.min(sectionIndex, sections.length - 1);
  return { section: sections[idx], index: idx, total: sections.length };
}
