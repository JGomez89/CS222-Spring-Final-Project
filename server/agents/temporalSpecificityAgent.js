import { callLLM } from './llmClient.js';

const SYSTEM = `You are a clinical research methodology reviewer evaluating time definition
quality for an observational study. Each component is SPECIFIC if it anchors to
a discrete event or numeric duration. It is VAGUE if described relationally or
without a number. It is ABSENT if the field is empty.
Return ONLY valid JSON. No preamble. No markdown fences.

Return:
{
  "status": "pass" | "warn" | "fail",
  "components": [
    {
      "name": "indexEvent" | "washoutPeriod" | "followUpWindow",
      "level": "specific" | "vague" | "absent",
      "issue": string | null,
      "suggestion": string | null
    }
  ]
}`;

const HAS_NUMBER = /\d+/;
const VAGUE_RELATIONAL = /\b(around|when|after|before|during|started|began)\b/i;
const DISCRETE_ANCHOR = /\b(date|first prescription|index date|ICD-10|diagnosis code|fill|initiation)\b/i;

function absentComponent(name) {
  return {
    name,
    level: 'absent',
    issue: `${name} is not defined.`,
    suggestion: `Define ${name} with a discrete anchor or numeric duration.`
  };
}

function evaluateIndexEvent(text) {
  const value = String(text || '').trim();
  if (!value) return absentComponent('indexEvent');
  if (DISCRETE_ANCHOR.test(value) && !VAGUE_RELATIONAL.test(value)) {
    return { name: 'indexEvent', level: 'specific', issue: null, suggestion: null };
  }
  if (VAGUE_RELATIONAL.test(value)) {
    return {
      name: 'indexEvent',
      level: 'vague',
      issue: 'Index event is described relationally without a discrete anchor.',
      suggestion: 'Anchor to a discrete event such as first prescription fill date.'
    };
  }
  return {
    name: 'indexEvent',
    level: 'vague',
    issue: 'Index event lacks a clear discrete anchor.',
    suggestion: 'Specify the exact date-defining event for time zero.'
  };
}

function evaluateWashout(text) {
  const value = String(text || '').trim();
  if (!value) return absentComponent('washoutPeriod');
  if (HAS_NUMBER.test(value)) {
    return { name: 'washoutPeriod', level: 'specific', issue: null, suggestion: null };
  }
  if (/prior|naive|excluded|without/i.test(value)) {
    return {
      name: 'washoutPeriod',
      level: 'vague',
      issue: 'Washout excludes prior exposure but lacks numeric duration.',
      suggestion: 'State washout as a numeric duration such as 12 months prior to index.'
    };
  }
  return {
    name: 'washoutPeriod',
    level: 'vague',
    issue: 'Washout period is not quantified.',
    suggestion: 'Add numeric duration and unit for prior exposure exclusion.'
  };
}

function evaluateFollowUp(text) {
  const value = String(text || '').trim();
  if (!value) return absentComponent('followUpWindow');
  const hasDuration = HAS_NUMBER.test(value) || /\b(month|year|day|week)\b/i.test(value);
  const hasCensor = /censor|death|disenroll|whichever|first outcome|end of/i.test(value);
  if (hasDuration && hasCensor) {
    return { name: 'followUpWindow', level: 'specific', issue: null, suggestion: null };
  }
  if (hasDuration) {
    return {
      name: 'followUpWindow',
      level: 'vague',
      issue: 'Follow-up has duration but no censoring conditions.',
      suggestion: 'Add censoring at death, disenrollment, or first outcome event.'
    };
  }
  if (/until|followed|observed/i.test(value)) {
    return {
      name: 'followUpWindow',
      level: 'vague',
      issue: 'Follow-up window is open-ended.',
      suggestion: 'Specify maximum duration and censoring rules from index date.'
    };
  }
  return {
    name: 'followUpWindow',
    level: 'vague',
    issue: 'Follow-up window is not fully specified.',
    suggestion: 'Define start point, maximum duration, and censoring conditions.'
  };
}

function deriveStatus(components) {
  const bad = components.filter((c) => c.level === 'vague' || c.level === 'absent');
  if (bad.length >= 2) return 'fail';
  if (bad.length === 1) return 'warn';
  return 'pass';
}

function evaluateLocally({ indexEvent, washoutPeriod, followUpDuration }) {
  const components = [
    evaluateIndexEvent(indexEvent),
    evaluateWashout(washoutPeriod),
    evaluateFollowUp(followUpDuration)
  ];
  return {
    status: deriveStatus(components),
    isHardBlock: false,
    components,
    runAt: Date.now()
  };
}

export async function runTemporalSpecificityCheck(body) {
  const { indexEvent = '', washoutPeriod = '', followUpDuration = '' } = body || {};

  let parsed = null;
  try {
    parsed = await callLLM({
      system: SYSTEM,
      user: JSON.stringify({ indexEvent, washoutPeriod, followUpDuration }),
      responseFormat: 'json'
    });
  } catch {
    parsed = null;
  }

  if (parsed?.components?.length) {
    const components = parsed.components.map((c) => ({
      name: c.name,
      level: c.level || 'vague',
      issue: c.issue || null,
      suggestion: c.suggestion || null
    }));
    return {
      check: {
        status: parsed.status || deriveStatus(components),
        isHardBlock: false,
        components,
        runAt: Date.now()
      }
    };
  }

  return { check: evaluateLocally({ indexEvent, washoutPeriod, followUpDuration }) };
}
