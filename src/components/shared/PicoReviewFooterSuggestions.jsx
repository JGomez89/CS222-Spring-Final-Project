import { AgentBadge } from './AgentBadge.jsx';

function PicoReviewSuggestionItem({
  fieldLabel,
  comment,
  recommendsPivot,
  suggestion,
  onApply
}) {
  return (
    <div className="tnx-pico-review-footer-suggestion">
      <div className="tnx-pico-review-footer-suggestion__meta">
        <AgentBadge size={10} />
        <span className="tnx-pico-review-footer-suggestion__field">{fieldLabel}</span>
        {recommendsPivot && (
          <span className="tnx-pico-review-footer-suggestion__pivot-tag">Pivoting</span>
        )}
      </div>
      <p className="tnx-pico-review-footer-suggestion__comment">{comment}</p>
      <button type="button" className="tnx-pico-review-footer-suggestion__apply" onClick={onApply}>
        Apply suggestion
      </button>
    </div>
  );
}

export function PicoReviewFooterSuggestions({ suggestions, onApplySuggestion }) {
  if (!suggestions?.length) return null;

  return (
    <div className="tnx-pico-review-footer-suggestions">
      {suggestions.map(({ fieldKey, label, comment, recommendsPivot, suggestion }) => (
        <PicoReviewSuggestionItem
          key={fieldKey}
          fieldLabel={label}
          comment={comment}
          recommendsPivot={recommendsPivot}
          suggestion={suggestion}
          onApply={() => onApplySuggestion?.(fieldKey, suggestion)}
        />
      ))}
    </div>
  );
}
