import assert from 'node:assert/strict';
import { describe, it, beforeEach } from 'node:test';
import { paperCache } from './paperCache.js';
import { mergePapersByPmid } from './pubmedService.js';

const samplePaper = (pmid, title = 'Test paper') => ({
  pmid: String(pmid),
  title,
  abstract: 'Sample abstract for testing PubMed cache behavior.',
  authors: 'Smith J',
  year: 2024,
  journal: 'Test Journal',
  doi: null,
  pmcid: null,
  meshTerms: [],
  source: 'pubmed',
  url: `https://pubmed.ncbi.nlm.nih.gov/${pmid}/`
});

describe('paperCache', () => {
  beforeEach(() => {
    paperCache.flush();
  });

  it('set and get round-trip by PMID', () => {
    const paper = samplePaper('12345');
    paperCache.set('12345', paper);
    const cached = paperCache.get('12345');
    assert.equal(cached.pmid, '12345');
    assert.equal(cached.title, paper.title);
    assert.equal(cached.abstract, paper.abstract);
  });

  it('setMany stores multiple papers', () => {
    paperCache.setMany([samplePaper('1'), samplePaper('2')]);
    assert.ok(paperCache.get('1'));
    assert.ok(paperCache.get('2'));
  });

  it('partition splits hits and misses', () => {
    paperCache.set('100', samplePaper('100'));
    paperCache.set('200', samplePaper('200'));

    const { hits, misses } = paperCache.partition(['100', '200', '300', '100']);

    assert.equal(hits.length, 2);
    assert.deepEqual(misses, ['300']);
    assert.equal(hits[0].pmid, '100');
    assert.equal(hits[1].pmid, '200');
  });

  it('partition dedupes duplicate PMIDs in input', () => {
    paperCache.set('42', samplePaper('42'));
    const { hits, misses } = paperCache.partition(['42', '42', '99']);
    assert.equal(hits.length, 1);
    assert.deepEqual(misses, ['99']);
  });
});

describe('mergePapersByPmid', () => {
  it('merges cached and fetched without duplicate PMIDs', () => {
    const cached = [samplePaper('1', 'Cached'), samplePaper('2', 'Cached two')];
    const fetched = [samplePaper('2', 'Fetched two'), samplePaper('3', 'Fetched three')];

    const merged = mergePapersByPmid(cached, fetched);

    assert.equal(merged.length, 3);
    const byPmid = Object.fromEntries(merged.map((p) => [p.pmid, p.title]));
    assert.equal(byPmid['1'], 'Cached');
    assert.equal(byPmid['2'], 'Fetched two');
    assert.equal(byPmid['3'], 'Fetched three');
  });
});
