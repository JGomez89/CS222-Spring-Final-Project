import NodeCache from 'node-cache';

const SEVEN_DAYS_SEC = 7 * 24 * 60 * 60;

const cache = new NodeCache({ stdTTL: SEVEN_DAYS_SEC, checkperiod: 3600, useClones: false });

function normalizePmid(pmid) {
  return String(pmid || '').trim();
}

export const paperCache = {
  get(pmid) {
    const key = normalizePmid(pmid);
    if (!key) return undefined;
    return cache.get(key);
  },

  set(pmid, paper) {
    const key = normalizePmid(pmid);
    if (!key || !paper) return;
    cache.set(key, { ...paper, pmid: key });
  },

  setMany(papers = []) {
    for (const paper of papers) {
      if (paper?.pmid) {
        this.set(paper.pmid, paper);
      }
    }
  },

  partition(pmids = []) {
    const hits = [];
    const misses = [];
    const seen = new Set();

    for (const raw of pmids) {
      const pmid = normalizePmid(raw);
      if (!pmid || seen.has(pmid)) continue;
      seen.add(pmid);

      const cached = this.get(pmid);
      if (cached) {
        hits.push(cached);
      } else {
        misses.push(pmid);
      }
    }

    return { hits, misses };
  },

  del(pmid) {
    cache.del(normalizePmid(pmid));
  },

  flush() {
    cache.flushAll();
  }
};
