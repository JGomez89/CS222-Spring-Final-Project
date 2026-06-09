const PICO_KEYS = ['population', 'exposure', 'comparator', 'outcome'];
const RESEARCH_STALE_MS = 24 * 60 * 60 * 1000;

function trim(value) {
  return String(value || '').trim();
}

function picoFieldChanged(prevPico, nextPico, field) {
  return trim(prevPico?.[field]) !== trim(nextPico?.[field]);
}

function areaChanged(prevArea, nextArea) {
  return (
    trim(prevArea?.primary) !== trim(nextArea?.primary) ||
    trim(prevArea?.secondary) !== trim(nextArea?.secondary)
  );
}

export function isResearchStale(retrievedAt) {
  if (!retrievedAt) return true;
  const ts = new Date(retrievedAt).getTime();
  if (Number.isNaN(ts)) return true;
  return Date.now() - ts > RESEARCH_STALE_MS;
}

export function getChangedPicoFields(prevPico = {}, nextPico = {}) {
  return PICO_KEYS.filter((key) => picoFieldChanged(prevPico, nextPico, key));
}

export function isOutcomeOnlyChange(prevPico = {}, nextPico = {}) {
  const changed = getChangedPicoFields(prevPico, nextPico);
  return changed.length === 1 && changed[0] === 'outcome';
}

export function shouldForceNoveltyResearch({
  prevPico,
  nextPico,
  prevArea,
  nextArea,
  researchCorpus,
  explicitResearch = false
}) {
  if (explicitResearch) return true;
  if (!researchCorpus?.pmids?.length) return true;
  if (isResearchStale(researchCorpus.retrievedAt)) return true;
  if (areaChanged(prevArea, nextArea)) return true;

  const changed = getChangedPicoFields(prevPico, nextPico);
  if (changed.some((key) => key === 'population' || key === 'exposure' || key === 'comparator')) {
    return true;
  }

  return false;
}

export function shouldReSynthesizeOnly({
  prevPico,
  nextPico,
  prevArea,
  nextArea,
  researchCorpus,
  explicitResearch = false
}) {
  if (shouldForceNoveltyResearch({
    prevPico,
    nextPico,
    prevArea,
    nextArea,
    researchCorpus,
    explicitResearch
  })) {
    return false;
  }
  return isOutcomeOnlyChange(prevPico, nextPico);
}
