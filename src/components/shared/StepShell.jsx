import { useProposal } from '../../context/ProposalContext.jsx';
import { HandsOffOverlay } from './HandsOffOverlay.jsx';

export function StepShell({ stepId, children }) {
  const { state } = useProposal();
  const readOnly = state.aiMode === 'hands-off' && state.handsOffRunning;

  return (
    <div className={readOnly ? 'pointer-events-none opacity-60' : ''}>
      <HandsOffOverlay />
      {children}
    </div>
  );
}
