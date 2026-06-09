/** @typedef {import('../types/pivot.ts').PICOVersionEntry} PICOVersionEntry */

const STORAGE_PREFIX = 'trinetx-pico-version-log-v1';

export function simpleHash(str) {
  let hash = 5381;
  for (let i = 0; i < str.length; i += 1) {
    hash = (hash * 33) ^ str.charCodeAt(i);
  }
  return Math.abs(hash).toString(36);
}

export function versionLogKey({ studyType, therapeuticArea, rawIdea }) {
  const ta = therapeuticArea?.primary || 'unknown';
  const ideaHash = simpleHash(String(rawIdea || '').trim()).slice(0, 8);
  return `${STORAGE_PREFIX}-${studyType || 'unknown'}-${ta}-${ideaHash}`;
}

/** @returns {PICOVersionEntry[]} */
export function loadVersionLog(key) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

/** @param {string} key @param {PICOVersionEntry[]} entries */
export function saveVersionLog(key, entries) {
  try {
    localStorage.setItem(key, JSON.stringify(entries));
  } catch {
    // ignore quota errors
  }
}

/** @param {PICOVersionEntry[]} entries @param {PICOVersionEntry} entry */
export function appendVersionLogEntry(entries, entry) {
  return [entry, ...entries];
}

export function createVersionEntry({
  pico,
  noveltyScore,
  tag,
  saturatedAxes = []
}) {
  return {
    id: `v-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    timestamp: new Date().toISOString(),
    pico,
    noveltyScore: noveltyScore ?? null,
    tag,
    saturatedAxes: saturatedAxes.length ? saturatedAxes : undefined
  };
}
