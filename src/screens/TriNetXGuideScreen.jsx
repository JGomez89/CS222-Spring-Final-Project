import SectionHeader from '../components/shared/SectionHeader.jsx';
import FloatingTile from '../components/shared/FloatingTile.jsx';
import StatusActionBar from '../components/shared/StatusActionBar.jsx';
import TriNetXStructureGuide from '../components/trinetx/TriNetXStructureGuide.jsx';
import { useApp } from '../context/AppContext.jsx';

export default function TriNetXGuideScreen() {
  const { state, dispatch } = useApp();

  return (
    <div className="app-page screen-teal screen-section">
      <h2 className="screen-h2">TriNetX Structure Guide</h2>
      <FloatingTile variant="teal" className="screen-section">
        <SectionHeader
          icon="ti-database"
          title="Keyword → TriNetX Translation"
          description="Educational reference for mapping your research keywords to TriNetX cohort structure. No live API calls."
          screenClass="screen-teal"
        />
        <TriNetXStructureGuide pico={state.pico} keywords={state.keywords} />
      </FloatingTile>

      <FloatingTile variant="teal">
        <StatusActionBar
          leftLabel="Navigation"
          leftValue="Proposal Studio"
          rightLabel="Mode"
          rightValue="Reference"
        >
          <button
            type="button"
            className="btn-secondary"
            onClick={() => dispatch({ type: 'SET_SCREEN', payload: 'studio' })}
          >
            <i className="ti ti-arrow-left" aria-hidden="true" />
            Back to Studio
          </button>
        </StatusActionBar>
      </FloatingTile>
    </div>
  );
}
