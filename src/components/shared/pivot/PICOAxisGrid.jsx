import { PICOAxisRow } from './PICOAxisRow.jsx';
import { picoToValues, picoAxisToKey } from '../../../utils/pivotAdapters.js';

const AXES = ['P', 'I', 'C', 'O'];

export function PICOAxisGrid({
  currentPico,
  suggestion,
  pivotAxes,
  saturatedAxes = [],
  onTogglePin,
  ariaBusy = false
}) {
  const values = picoToValues(currentPico);
  const spec = suggestion?.spec || {};

  return (
    <div className="space-y-2" aria-busy={ariaBusy || undefined}>
      {AXES.map((axis) => {
        const key = picoAxisToKey(axis);
        const isPinned = pivotAxes[key]?.pinned === true;
        const isChanging = suggestion?.changedAxis === axis;
        const currentValue = values[axis];
        const proposedValue = String(spec[key] || '').trim();
        const isSaturated = saturatedAxes.includes(axis);

        return (
          <PICOAxisRow
            key={axis}
            axis={axis}
            currentValue={currentValue}
            proposedValue={proposedValue}
            isChanging={isChanging}
            isPinned={isPinned}
            isSaturated={isSaturated}
            onTogglePin={onTogglePin}
          />
        );
      })}
    </div>
  );
}
