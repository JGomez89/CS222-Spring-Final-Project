import assert from 'node:assert/strict';
import { describe, it, beforeEach } from 'node:test';
import {
  resolvePapersFromPmids,
  PaperCacheMissError,
  rankPriorWork
} from './noveltyAgent.js';
import { paperCache } from '../services/paperCache.js';

const samplePaper = (pmid) => ({
  pmid: String(pmid),
  title: `Paper ${pmid}`,
  abstract: 'Abstract text for testing synthesis resolution.',
  authors: 'Author A',
  year: 2024,
  journal: 'Test Journal',
  doi: null,
  pmcid: null,
  meshTerms: [],
  source: 'pubmed',
  url: `https://pubmed.ncbi.nlm.nih.gov/${pmid}/`,
  heuristicScore: 80,
  tier: 'A',
  dimensions: {}
});

describe('noveltyAgent split helpers', () => {
  beforeEach(() => {
    paperCache.flush();
  });

  it('resolvePapersFromPmids returns cached papers', () => {
    paperCache.setMany([samplePaper('111'), samplePaper('222')]);
    const papers = resolvePapersFromPmids(['111', '222']);
    assert.equal(papers.length, 2);
    assert.equal(papers[0].pmid, '111');
  });

  it('resolvePapersFromPmids throws PaperCacheMissError on misses', () => {
    paperCache.set('111', samplePaper('111'));
    assert.throws(
      () => resolvePapersFromPmids(['111', '999']),
      (err) => {
        assert.ok(err instanceof PaperCacheMissError);
        assert.deepEqual(err.missingPmids, ['999']);
        assert.equal(err.statusCode, 400);
        return true;
      }
    );
  });

  it('rankPriorWork preserves export for adapter compatibility', () => {
    const ranked = rankPriorWork([
      { title: 'A', relevanceRank: 2, relevanceScore: 70, closeness: 'Adjacent' },
      { title: 'B', relevanceRank: 1, relevanceScore: 90, closeness: 'Exact' }
    ]);
    assert.equal(ranked[0].relevanceRank, 1);
    assert.equal(ranked[0].title, 'B');
  });
});
