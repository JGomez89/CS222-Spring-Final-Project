import { expandTerms, getDesignTerms } from './queryBuilder.js';

function matchScore(terms, haystack) {
  if (!terms?.length) return 1.0;
  const matches = terms.filter((t) => haystack.includes(t.toLowerCase())).length;
  return matches / terms.length;
}

function dimensionValue(score, threshold = 0.3) {
  if (score >= threshold) return 'yes';
  if (score > 0) return 'partial';
  return 'no';
}

export function scoreRelevanceDimensions(paper, { pico, studyType, therapeuticArea }) {
  const { exposure, comparator, outcome, population } = pico;
  const haystack = `${paper.title} ${paper.abstract} ${paper.meshTerms?.join(' ')}`.toLowerCase();

  const interventionTerms = expandTerms(exposure);
  const comparatorTerms = comparator ? expandTerms(comparator) : [];
  const outcomeTerms = expandTerms(outcome);
  const populationTerms = expandTerms(population);
  const designTerms = getDesignTerms(studyType);
  const dataSourceTerms = ['trinetx', 'ehr', 'electronic health record', 'real-world', 'real world'];
  const areaTerms = expandTerms(therapeuticArea?.primary || '');

  const interventionScore = matchScore(interventionTerms, haystack);
  const comparatorScore = matchScore(comparatorTerms, haystack);
  const outcomeScore = matchScore(outcomeTerms, haystack);
  const designScore = matchScore(designTerms, haystack);
  const areaScore = matchScore(areaTerms, haystack);
  const dataSourceScore = matchScore(dataSourceTerms, haystack);

  const dimensions = {
    therapeuticArea: dimensionValue(areaScore),
    intervention: dimensionValue(interventionScore),
    comparator: !comparator ? 'yes' : dimensionValue(comparatorScore),
    outcome: dimensionValue(outcomeScore),
    studyDesign: designScore >= 0.2 ? 'yes' : designScore > 0 ? 'partial' : 'no',
    dataSource: dimensionValue(dataSourceScore)
  };

  const weights = {
    therapeuticArea: 15,
    intervention: 22,  // reduced from 30 to make room for dataSource
    comparator: 20,
    outcome: 25,
    studyDesign: 10,
    dataSource: 8    // activated: RWE/EHR/TriNetX papers get proper weight
  };
  const scoreMap = { yes: 1.0, partial: 0.5, no: 0.0 };
  const total = Object.entries(dimensions).reduce(
    (sum, [dim, val]) => sum + weights[dim] * scoreMap[val],
    0
  );
  const maxScore = Object.values(weights).reduce((s, w) => s + w, 0);
  const heuristicScore = total / maxScore;

  return {
    dimensions,
    heuristicScore,
    tier: heuristicScore >= 0.65 ? 1 : heuristicScore >= 0.4 ? 2 : 3
  };
}

export function filterAndTierPapers(papers, context) {
  return papers
    .map((p) => {
      const scored = scoreRelevanceDimensions(p, context);
      // Cross-query frequency bonus: papers appearing in more queries are more likely relevant
      const frequencyBonus = Math.min((p.queryFrequency || 1) / 8, 1.0) * 0.15;
      // Recency boost: 2022+ papers get a 10% lift to surface recent saturation evidence
      const recencyBoost = (p.year >= 2022) ? 1.1 : 1.0;
      const adjustedScore = (scored.heuristicScore * 0.85 + frequencyBonus) * recencyBoost;
      const tier = adjustedScore >= 0.65 ? 1 : adjustedScore >= 0.4 ? 2 : 3;
      return { ...p, ...scored, adjustedScore, tier };
    })
    .filter((p) => p.adjustedScore >= 0.4)
    .sort((a, b) => b.adjustedScore - a.adjustedScore)
    .slice(0, 60);
}
