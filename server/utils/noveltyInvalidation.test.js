import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  shouldForceNoveltyResearch,
  shouldReSynthesizeOnly,
  isResearchStale,
  isOutcomeOnlyChange,
  getChangedPicoFields
} from '../../src/utils/noveltyInvalidation.js';

const basePico = {
  population: 'Adults with T2D',
  exposure: 'Semaglutide',
  comparator: 'DPP-4 inhibitors',
  outcome: 'MACE'
};

const corpus = {
  researchRunId: 'run-1',
  pmids: ['1', '2'],
  retrievedAt: new Date().toISOString(),
  queriesUsed: ['primary']
};

describe('noveltyInvalidation', () => {
  it('forces research when corpus is missing', () => {
    assert.equal(
      shouldForceNoveltyResearch({
        prevPico: basePico,
        nextPico: basePico,
        prevArea: { primary: 'Endocrine' },
        nextArea: { primary: 'Endocrine' },
        researchCorpus: null
      }),
      true
    );
  });

  it('forces research on population change', () => {
    assert.equal(
      shouldForceNoveltyResearch({
        prevPico: basePico,
        nextPico: { ...basePico, population: 'Pediatric T2D' },
        prevArea: { primary: 'Endocrine' },
        nextArea: { primary: 'Endocrine' },
        researchCorpus: corpus
      }),
      true
    );
  });

  it('forces research on comparator change', () => {
    assert.equal(
      shouldForceNoveltyResearch({
        prevPico: basePico,
        nextPico: { ...basePico, comparator: 'SGLT2 inhibitors' },
        prevArea: { primary: 'Endocrine' },
        nextArea: { primary: 'Endocrine' },
        researchCorpus: corpus
      }),
      true
    );
  });

  it('allows re-synthesize only on outcome-only change', () => {
    const nextPico = { ...basePico, outcome: 'Heart failure hospitalization' };
    assert.equal(
      shouldForceNoveltyResearch({
        prevPico: basePico,
        nextPico,
        prevArea: { primary: 'Endocrine' },
        nextArea: { primary: 'Endocrine' },
        researchCorpus: corpus
      }),
      false
    );
    assert.equal(
      shouldReSynthesizeOnly({
        prevPico: basePico,
        nextPico,
        prevArea: { primary: 'Endocrine' },
        nextArea: { primary: 'Endocrine' },
        researchCorpus: corpus
      }),
      true
    );
    assert.equal(isOutcomeOnlyChange(basePico, nextPico), true);
  });

  it('forces research when therapeutic area changes', () => {
    assert.equal(
      shouldForceNoveltyResearch({
        prevPico: basePico,
        nextPico: basePico,
        prevArea: { primary: 'Endocrine' },
        nextArea: { primary: 'Cardiology' },
        researchCorpus: corpus
      }),
      true
    );
  });

  it('forces research when corpus is older than 24 hours', () => {
    const staleCorpus = {
      ...corpus,
      retrievedAt: new Date(Date.now() - 25 * 60 * 60 * 1000).toISOString()
    };
    assert.equal(isResearchStale(staleCorpus.retrievedAt), true);
    assert.equal(
      shouldForceNoveltyResearch({
        prevPico: basePico,
        nextPico: basePico,
        prevArea: { primary: 'Endocrine' },
        nextArea: { primary: 'Endocrine' },
        researchCorpus: staleCorpus
      }),
      true
    );
  });

  it('tracks changed PICO fields', () => {
    assert.deepEqual(
      getChangedPicoFields(basePico, { ...basePico, outcome: 'Stroke' }),
      ['outcome']
    );
  });
});
