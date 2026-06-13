/**
 * Build a ProposalInput object from AppContext state.
 * Prefers filteredPapers (abstracts in-memory) over PMIDs alone.
 */
export function buildProposalInput(state) {
  const papers = state.novelty.filteredPapers || [];

  return {
    pico: state.pico,
    abstracts: papers.map(p => ({
      pmid: p.pmid,
      title: p.title || '',
      abstract: p.abstract || '',
      year: p.year,
      url: p.url || `https://pubmed.ncbi.nlm.nih.gov/${p.pmid}/`
    })),
    supportingPmids: state.novelty.supportingPmids || [],
    gapStatement: state.novelty.gapStatement || '',
    whatIsKnown: state.novelty.whatIsKnown || '',
    whatIsMissing: state.novelty.whatIsMissing || '',
    domainNarrative: state.domainNarrative || null,
    studyType: 'tte',
    therapeuticArea: state.therapeuticArea,
    keywords: {
      clinical: state.keywords.clinical || [],
      methodological: state.keywords.methodological || [],
      mechanistic: state.keywords.mechanistic || [],
      userGenerated: state.keywords.userGenerated || []
    }
  };
}
