/**
 * Corpus cache — stores prepare() output keyed by corpusId.
 * 1-hour TTL mirrors session lifecycle.
 * API mirrors paperCache.js.
 */

import NodeCache from 'node-cache';

const ONE_HOUR_SEC = 60 * 60;

const cache = new NodeCache({ stdTTL: ONE_HOUR_SEC, checkperiod: 300, useClones: false });

export const corpusCache = {
  set(corpusId, data) {
    if (!corpusId || !data) return;
    cache.set(String(corpusId), data);
  },

  get(corpusId) {
    if (!corpusId) return undefined;
    return cache.get(String(corpusId));
  },

  del(corpusId) {
    cache.del(String(corpusId));
  },

  flush() {
    cache.flushAll();
  }
};
