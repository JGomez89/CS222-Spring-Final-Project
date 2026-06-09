import NodeCache from 'node-cache';

const cache = new NodeCache({ stdTtl: 86400, checkperiod: 3600, useClones: false });

export const retrievalCache = {
  get: (key) => cache.get(key),
  set: (key, value) => cache.set(key, value),
  del: (key) => cache.del(key),
  flush: () => cache.flushAll()
};

export function buildCacheKey(pico, studyType, therapeuticArea) {
  const normalized = {
    exposure: pico?.exposure?.toLowerCase().trim(),
    comparator: pico?.comparator?.toLowerCase().trim(),
    outcome: pico?.outcome?.toLowerCase().trim(),
    population: pico?.population?.toLowerCase().trim(),
    studyType,
    therapeuticArea: therapeuticArea?.primary?.toLowerCase().trim()
  };
  return JSON.stringify(normalized);
}
