export function buildResearchCorpus(research) {
  return {
    researchRunId: research.researchRunId,
    pmids: (research.retrievedPapers || []).map((p) => p.pmid).filter(Boolean),
    retrievedAt: research.retrieval?.retrievedAt || new Date().toISOString(),
    queriesUsed: research.retrieval?.queriesUsed || []
  };
}
