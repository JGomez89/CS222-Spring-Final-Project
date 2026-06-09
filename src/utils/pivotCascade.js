export const PICO_CASCADE = ['population', 'exposure', 'comparator', 'outcome'];

const AXIS_LABELS = {
  population: 'Population',
  exposure: 'Intervention',
  comparator: 'Comparator',
  outcome: 'Outcome'
};

export function clonePivotAxes(pivotAxes, axisKeys = PICO_CASCADE) {
  return axisKeys.reduce((acc, key) => {
    const axis = pivotAxes?.[key] || { pinned: false, softPinned: false, value: '' };
    acc[key] = { ...axis };
    return acc;
  }, {});
}

export function unpinAllPivotAxes(pivotAxes, pico = {}, axisKeys = PICO_CASCADE) {
  return axisKeys.reduce((acc, key) => {
    acc[key] = {
      ...pivotAxes[key],
      pinned: false,
      softPinned: false,
      value: pico[key] || pivotAxes[key]?.value || ''
    };
    return acc;
  }, { ...pivotAxes });
}

export function applyPivotToggle(pivotAxes, axis, picoValue) {
  const current = pivotAxes[axis] || { pinned: true, softPinned: false, value: '' };
  const willPivot = current.pinned !== false;

  const next = { ...pivotAxes };

  if (willPivot) {
    next[axis] = { ...current, pinned: false, softPinned: false, value: picoValue || '' };

    const axisIndex = PICO_CASCADE.indexOf(axis);
    if (axisIndex >= 0) {
      PICO_CASCADE.slice(axisIndex + 1).forEach((downstream) => {
        const downstreamAxis = next[downstream];
        if (downstreamAxis?.pinned !== false) {
          next[downstream] = { ...downstreamAxis, softPinned: true };
        }
      });
    }
  } else {
    next[axis] = { ...current, pinned: true, softPinned: false, value: picoValue || '' };
  }

  return next;
}

export function buildCascadeWarning(pivotAxes, pivotedAxis) {
  const axisIndex = PICO_CASCADE.indexOf(pivotedAxis);
  if (axisIndex < 0) return '';

  const softPinned = PICO_CASCADE.slice(axisIndex + 1).filter(
    (key) => pivotAxes[key]?.softPinned
  );

  if (!softPinned.length) return '';

  const pivotedLabel = AXIS_LABELS[pivotedAxis] || pivotedAxis;
  const downstreamLabels = softPinned.map((key) => AXIS_LABELS[key] || key);

  const joined =
    downstreamLabels.length === 1
      ? downstreamLabels[0]
      : `${downstreamLabels.slice(0, -1).join(', ')} and ${downstreamLabels[downstreamLabels.length - 1]}`;

  return `You're pivoting ${pivotedLabel}. Your pinned ${joined} may no longer apply to the new ${pivotedLabel.toLowerCase()} — marked for review.`;
}

export function splitPivotAxes(pivotAxes, axisKeys = PICO_CASCADE) {
  const pinnedAxes = axisKeys.filter((k) => pivotAxes[k]?.pinned && !pivotAxes[k]?.softPinned);
  const softPinnedAxes = axisKeys.filter((k) => pivotAxes[k]?.softPinned);
  const openPivotAxes = axisKeys.filter((k) => !pivotAxes[k]?.pinned);

  return { pinnedAxes, softPinnedAxes, pivotAxes: openPivotAxes };
}

export function persistPreviewPinsToPivotAxes({
  previewPivotAxes,
  previewBaselinePico,
  committedPico,
  axisKeys = PICO_CASCADE
}) {
  if (!previewPivotAxes) return null;

  return axisKeys.reduce((acc, key) => {
    const previewPinned = previewPivotAxes[key]?.pinned === true;
    const committedValue = String(committedPico?.[key] ?? '').trim();
    const baselineValue = String(previewBaselinePico?.[key] ?? '').trim();
    const persistBluePin = previewPinned && committedValue === baselineValue;

    acc[key] = {
      pinned: persistBluePin,
      softPinned: false,
      value: committedPico?.[key] ?? ''
    };
    return acc;
  }, {});
}
