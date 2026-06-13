import InputBlock from '../shared/InputBlock.jsx';
import AgentStatus from '../shared/AgentStatus.jsx';
import StatusBadge from '../shared/StatusBadge.jsx';
import { useApp } from '../../context/AppContext.jsx';

export default function ProposalPane({ agentMessage, highlights = [], streamingText = null }) {
  const { state, dispatch } = useApp();
  // During generation, show streaming assembled text (read-only); otherwise show editable state
  const displayText = streamingText !== null ? streamingText : state.proposalText;

  const highlightSet = new Set();
  for (const h of highlights) {
    if (h.charStart != null && h.charEnd != null) {
      for (let i = h.charStart; i < h.charEnd; i++) highlightSet.add(i);
    }
  }

  return (
    <div>
      <InputBlock label="Proposal Draft" icon="ti-file-text" htmlFor="proposal-editor">
        <AgentStatus message={agentMessage} />
        {state.proposalStatus === 'error' && (
          <StatusBadge variant="red" icon="ti-x">Generation failed</StatusBadge>
        )}
        <textarea
          id="proposal-editor"
          className="form-textarea proposal-editor"
          value={displayText}
          readOnly={streamingText !== null}
          onChange={(e) => {
            if (streamingText !== null) return;
            dispatch({ type: 'SET_PROPOSAL_TEXT', payload: e.target.value });
          }}
          placeholder={streamingText !== null ? 'Generating…' : 'Proposal markdown will appear here…'}
        />
        {highlights.length > 0 && (
          <div className="card-tags" style={{ marginTop: '0.35rem' }}>
            <span className="pill-tag">{highlights.length} cited sentences highlighted</span>
          </div>
        )}
      </InputBlock>
    </div>
  );
}
