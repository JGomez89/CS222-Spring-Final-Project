import { callLLM } from './llmClient.js';
import { isComparatorApplicable } from '../panel/picoNormalize.js';

const SYSTEM = `You are a clinical research methodology reviewer.
Evaluate the specificity of each PICO component for a real-world evidence study.
A component is SPECIFIC if it is precise enough to build a TriNetX query group from it.
A component is MODERATE if it names a category but lacks precision.
A component is VAGUE if it cannot be translated into a specific code or query term.
Return ONLY valid JSON. No preamble. No markdown fences.

Return:
{
  "status": "pass" | "warn" | "fail",
  "dimensions": [
    {
      "field": "population" | "intervention" | "comparator" | "outcome",
      "level": "specific" | "moderate" | "vague",
      "applicable": true | false,
      "issue": string | null,
      "suggestion": string | null
    }
  ]
}
issue and suggestion must be null when level is "specific".
issue and suggestion must each be one sentence maximum.`;

const VAGUE_FUNCTIONAL = /\b(a|an|some|another|different|other)\s+(medication|drug|treatment|therapy|antidiabetic|psychiatric|medicine)\b/i;
const VAGUE_OUTCOME = /quality of life|patient satisfaction|mental health outcomes|wellbeing|well-being|clinical improvement|\bmood\b|questionnaire|PRO\b/i;
const NAMED_CLASS = /\b(GLP-1|DPP-4|SSRI|SNRI|statin|beta-blocker|agonist|inhibitor|blocker)\b/i;
const NAMED_AGENT = /\b(semaglutide|liraglutide|sitagliptin|saxagliptin|metformin|insulin)\b/i;
const POP_QUALIFIER = /\b(aged|age|years|male|female|comorbid|prior|without|with T2DM|T1DM|bipolar|hypertension)\b/i;

function emptyDimension(field) {
  return {
    field,
    level: 'vague',
    applicable: true,
    issue: 'Field is empty.',
    suggestion: `Define the ${field} before evaluating specificity.`
  };
}

function evaluatePopulation(text) {
  const value = String(text || '').trim();
  if (!value) return emptyDimension('population');
  const qualifiers = (value.match(POP_QUALIFIER) || []).length;
  if (qualifiers >= 2) {
    return { field: 'population', level: 'specific', applicable: true, issue: null, suggestion: null };
  }
  if (qualifiers >= 1) {
    return {
      field: 'population',
      level: 'moderate',
      applicable: true,
      issue: 'Population has only one qualifier.',
      suggestion: 'Add age range, comorbidity, or prior treatment restriction.'
    };
  }
  return {
    field: 'population',
    level: 'vague',
    applicable: true,
    issue: 'Population is a disease label without qualifiers.',
    suggestion: 'Add age range, sex, comorbidity, or prior treatment criteria.'
  };
}

function evaluateDrugField(field, text) {
  const value = String(text || '').trim();
  if (!value) return emptyDimension(field);
  if (VAGUE_FUNCTIONAL.test(value)) {
    return {
      field,
      level: 'vague',
      applicable: true,
      issue: `${field} is described functionally without naming a drug class or agent.`,
      suggestion: 'Name a specific drug class and optionally specific agents.'
    };
  }
  if (NAMED_AGENT.test(value) && NAMED_CLASS.test(value)) {
    return { field, level: 'specific', applicable: true, issue: null, suggestion: null };
  }
  if (NAMED_CLASS.test(value) || /\b[A-Z]{2,}[- ]?\d*\b/.test(value)) {
    return { field, level: 'moderate', applicable: true, issue: null, suggestion: null };
  }
  if (value.split(/\s+/).length >= 3) {
    return { field, level: 'moderate', applicable: true, issue: null, suggestion: null };
  }
  return {
    field,
    level: 'vague',
    applicable: true,
    issue: `${field} lacks a named drug class or agent.`,
    suggestion: 'Specify a drug class such as GLP-1 agonists or DPP-4 inhibitors.'
  };
}

function evaluateOutcome(text) {
  const value = String(text || '').trim();
  if (!value) return emptyDimension('outcome');
  if (VAGUE_OUTCOME.test(value)) {
    return {
      field: 'outcome',
      level: 'vague',
      applicable: true,
      issue: 'Outcome is too vague to map to an EHR-coded event.',
      suggestion: 'Choose a named clinical event such as hospitalization or stroke.'
    };
  }
  if (/\b(hospitalization|mortality|stroke|infarction|episode|fracture|fibrillation|HbA1c)\b/i.test(value)) {
    const hasContext = /\b(new-onset|requiring|≥|>=|threshold|severe|primary)\b/i.test(value);
    return {
      field: 'outcome',
      level: hasContext ? 'specific' : 'moderate',
      applicable: true,
      issue: hasContext ? null : 'Outcome is named but lacks qualifying context.',
      suggestion: hasContext ? null : 'Add severity, setting, or measurement threshold.'
    };
  }
  return {
    field: 'outcome',
    level: 'moderate',
    applicable: true,
    issue: 'Outcome may need sharper EHR mapping.',
    suggestion: 'Name a discrete clinical event with qualifying context.'
  };
}

function deriveStatus(dimensions) {
  const applicable = dimensions.filter((d) => d.applicable);
  const vague = applicable.filter((d) => d.level === 'vague');
  const outcomeVague = vague.some((d) => d.field === 'outcome');
  if (outcomeVague || vague.length >= 2) return 'fail';
  if (vague.length === 1) return 'warn';
  return 'pass';
}

function evaluateLocally(pico, studyType) {
  const comparatorApplicable = isComparatorApplicable(studyType, pico.comparator);
  const dimensions = [
    evaluatePopulation(pico.population),
    evaluateDrugField('intervention', pico.intervention),
    comparatorApplicable
      ? evaluateDrugField('comparator', pico.comparator)
      : {
          field: 'comparator',
          level: 'specific',
          applicable: false,
          issue: null,
          suggestion: null
        },
    evaluateOutcome(pico.outcome)
  ];
  return {
    status: deriveStatus(dimensions),
    isHardBlock: false,
    dimensions,
    runAt: Date.now()
  };
}

export async function runSpecificityCheck({ pico, studyType }) {
  const comparatorApplicable = isComparatorApplicable(studyType, pico?.comparator);
  const comparatorLabel = comparatorApplicable
    ? pico?.comparator || ''
    : 'N/A — no comparator for this study type';

  let parsed = null;
  try {
    parsed = await callLLM({
      system: SYSTEM,
      user: JSON.stringify({
        studyType,
        population: pico?.population || '',
        intervention: pico?.intervention || '',
        comparator: comparatorLabel,
        outcome: pico?.outcome || ''
      }),
      responseFormat: 'json'
    });
  } catch {
    parsed = null;
  }

  if (parsed?.dimensions?.length) {
    const dimensions = parsed.dimensions.map((d) => {
      if (d.field === 'comparator' && !comparatorApplicable) {
        return { field: 'comparator', level: 'specific', applicable: false, issue: null, suggestion: null };
      }
      return {
        field: d.field,
        level: d.level || 'moderate',
        applicable: d.field === 'comparator' ? comparatorApplicable : d.applicable !== false,
        issue: d.issue || null,
        suggestion: d.suggestion || null
      };
    });
    return {
      check: {
        status: parsed.status || deriveStatus(dimensions),
        isHardBlock: false,
        dimensions,
        runAt: Date.now()
      }
    };
  }

  return { check: evaluateLocally(pico || {}, studyType) };
}
