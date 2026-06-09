export const PICO_REVIEW_FIELDS = ['population', 'exposure', 'comparator', 'outcome'];

export const PICO_REVIEW_LABELS = {
  population: 'Population',
  exposure: 'Intervention / Exposure',
  comparator: 'Comparator',
  outcome: 'Outcome'
};

export function createEmptyPicoReview() {
  return {
    compoundAim: false,
    summary: '',
    reviewedAt: null,
    fields: PICO_REVIEW_FIELDS.reduce((acc, key) => {
      acc[key] = { status: 'ok', comment: '', recommendsPivot: false, suggestion: '' };
      return acc;
    }, {})
  };
}

export function getFieldReview(review, field) {
  return (
    review?.fields?.[field] || { status: 'ok', comment: '', recommendsPivot: false, suggestion: '' }
  );
}

export function getActionableReviewSuggestions(review) {
  if (!review?.fields) return [];

  return PICO_REVIEW_FIELDS.flatMap((fieldKey) => {
    const field = getFieldReview(review, fieldKey);
    if (!field.suggestion) return [];

    return [
      {
        fieldKey,
        label: PICO_REVIEW_LABELS[fieldKey],
        comment: field.comment,
        recommendsPivot: field.recommendsPivot,
        suggestion: field.suggestion
      }
    ];
  });
}

export function hasBlockingReview(review) {
  if (!review) return true;
  if (review.compoundAim) return true;
  return PICO_REVIEW_FIELDS.some((key) => getFieldReview(review, key).status === 'block');
}

export function isPicoReviewComplete(state) {
  if (!state.picoReview?.reviewedAt) return false;
  if (state.picoReviewStale) return false;
  return !hasBlockingReview(state.picoReview);
}

export function getPicoReviewBlockers(state) {
  const blockers = [];
  const review = state.picoReview;

  if (!review?.reviewedAt) {
    blockers.push('Run PICO Reviewer after searching prior work.');
    return blockers;
  }

  if (state.picoReviewStale) {
    blockers.push('PICO changed — run PICO Reviewer again.');
  }

  if (review.compoundAim) {
    blockers.push('Resolve compound aim before continuing.');
  }

  PICO_REVIEW_FIELDS.forEach((key) => {
    const field = getFieldReview(review, key);
    if (field.status === 'block') {
      blockers.push(`Apply or edit flagged ${PICO_REVIEW_LABELS[key]} field.`);
    }
  });

  return blockers;
}
