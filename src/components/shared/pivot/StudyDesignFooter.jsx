import { PicoReviewFooterSuggestions } from '../PicoReviewFooterSuggestions.jsx';
import { PivotPreviewChrome } from './PivotPreviewChrome.jsx';

export function StudyDesignFooter({ suggestions = [], onApplySuggestion, previewActive, ...pivotProps }) {
  const hasSuggestions = suggestions.length > 0;
  const innerClass = [
    'tnx-study-design-footer-inner',
    hasSuggestions && 'tnx-study-design-footer-inner--with-suggestions',
    previewActive && !hasSuggestions && 'tnx-study-design-footer-inner--preview-only'
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div className={innerClass}>
      <PicoReviewFooterSuggestions
        suggestions={suggestions}
        onApplySuggestion={onApplySuggestion}
      />
      <PivotPreviewChrome previewActive={previewActive} {...pivotProps} />
    </div>
  );
}
