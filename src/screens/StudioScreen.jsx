import { useEffect, useState, useCallback } from 'react';
import SectionHeader from '../components/shared/SectionHeader.jsx';
import FloatingTile from '../components/shared/FloatingTile.jsx';
import StatusActionBar from '../components/shared/StatusActionBar.jsx';
import ProposalPane from '../components/studio/ProposalPane.jsx';
import RubricPane from '../components/studio/RubricPane.jsx';
import RevisionOverlay from '../components/studio/RevisionOverlay.jsx';
import ExportButton from '../components/studio/ExportButton.jsx';
import ProjectIntelPanel from '../components/studio/ProjectIntelPanel.jsx';
import { useApp, useAutopilotCallbacksRef } from '../context/AppContext.jsx';
import { gradeProposal, runIntelReasoning } from '../utils/api.js';
import { useProposalPipeline } from '../hooks/useProposalPipeline.js';
import { SECTION_ORDER } from '../utils/sectionOrder.js';

export default function StudioScreen() {
  const { state, dispatch } = useApp();
  const autopilotCallbacksRef = useAutopilotCallbacksRef();
  const [agentMessage, setAgentMessage] = useState('');
  const { runPrepare, runGenerate } = useProposalPipeline();

  // -------------------------------------------------------------------------
  // Grade
  // -------------------------------------------------------------------------
  const runGrade = useCallback(async (proposalText) => {
    dispatch({ type: 'SET_GRADE_STATUS', payload: 'loading' });
    setAgentMessage('Grading…');
    try {
      const result = await gradeProposal({
        proposalText: proposalText || state.proposalText,
        studyType: 'tte',
        pico: state.pico,
        domainNarrative: state.domainNarrative || null,
        keywords: state.keywords
      });
      dispatch({
        type: 'SET_GRADE',
        payload: {
          gradeResult: result.gradeResult,
          sentenceBank: result.sentenceBank,
          wordCount: result.wordCount,
          gradeStatus: 'done'
        }
      });
    } catch (error) {
      console.error(error);
      dispatch({ type: 'SET_GRADE_STATUS', payload: 'error' });
    } finally {
      setAgentMessage('');
    }
  }, [dispatch, state.proposalText, state.pico, state.domainNarrative, state.keywords]);

  // -------------------------------------------------------------------------
  // Auto-trigger prepare when studio is entered with novelty done + pipeline idle
  // -------------------------------------------------------------------------
  useEffect(() => {
    if (state.currentScreen !== 'studio') return;
    if (state.novelty?.status !== 'done') return;
    if (state.pipeline.status !== 'idle') return;

    runPrepare();
  }, [
    state.currentScreen,
    state.novelty?.status,
    state.pipeline.status,
    runPrepare
  ]);

  // -------------------------------------------------------------------------
  // Watch for pipeline 'done' → trigger grade
  // -------------------------------------------------------------------------
  useEffect(() => {
    if (state.pipeline.status !== 'done') return;
    if (!state.proposalText) return;
    if (state.gradeStatus === 'loading' || state.gradeStatus === 'done') return;

    runGrade(state.proposalText);
  }, [state.pipeline.status, state.proposalText, state.gradeStatus, runGrade]);

  // -------------------------------------------------------------------------
  // Agent status message driven by pipeline status + autopilot phase
  // -------------------------------------------------------------------------
  useEffect(() => {
    const { status, activePass } = state.pipeline;
    const { active, phase, paused } = state.autopilot;

    if (active && paused) {
      setAgentMessage('Autopilot paused');
      return;
    }
    if (active && phase === 'studio-loop') {
      setAgentMessage(`Autopilot — iteration ${state.iterationCount + 1}: preparing next round…`);
      return;
    }
    if (status === 'preparing') setAgentMessage('Preparing study design…');
    else if (status === 'awaiting-confirm') {
      setAgentMessage(active ? 'Autopilot: auto-confirming design spec…' : 'Review and confirm design spec');
    }
    else if (status === 'generating') {
      const passName = activePass >= 0 && activePass < 6
        ? ['Distill', 'Argument', 'Spine', 'Write', 'Verify', 'Refine'][activePass]
        : 'Generating';
      setAgentMessage(`Pass ${activePass >= 0 ? activePass : ''}: ${passName}…`);
    } else if (status === 'done') setAgentMessage('');
    else if (status === 'error') setAgentMessage('');
  }, [state.pipeline.status, state.pipeline.activePass, state.autopilot, state.iterationCount]);

  // -------------------------------------------------------------------------
  // Confirm handler from ProjectIntelPanel
  // -------------------------------------------------------------------------
  const handleConfirm = useCallback(async (confirmedSpec) => {
    dispatch({ type: 'SET_PIPELINE', payload: { confirmedDesignSpec: confirmedSpec } });
    await runGenerate(confirmedSpec);
  }, [dispatch, runGenerate]);

  // -------------------------------------------------------------------------
  // Intel fill handler — autopilot calls this between studio-prepare and studio-generate.
  // Runs anchor-paper reasoning over the proposed spec and updates pipeline state
  // so ProjectIntelPanel displays the enriched values before auto-confirm.
  // -------------------------------------------------------------------------
  const handleFillIntel = useCallback(async (proposedSpec) => {
    try {
      const ledger = state.pipeline.ledger || [];
      const result = await runIntelReasoning({
        pico: state.pico,
        proposedDesignSpec: proposedSpec,
        ledger
      });
      // Push enriched spec back so ProjectIntelPanel reflects updated fields
      dispatch({ type: 'SET_PIPELINE', payload: { proposedDesignSpec: result } });
    } catch (err) {
      // Non-fatal — autopilot continues with original proposed spec
      console.warn('[StudioScreen] handleFillIntel failed, continuing with proposed spec:', err.message);
    }
  }, [state.pico, state.pipeline.ledger, dispatch]);

  // Register callbacks for autopilot — written to shared ref so useAutopilot can call them
  useEffect(() => {
    autopilotCallbacksRef.current = {
      ...autopilotCallbacksRef.current,
      onConfirm: handleConfirm,
      onGrade: runGrade,
      onFillIntel: handleFillIntel
    };
  }, [handleConfirm, runGrade, handleFillIntel, autopilotCallbacksRef]);

  // Collect refine edits for CAG annotations
  const refineEdits = state.pipeline.structuralRubric?.refineEdits || [];

  const highlights = (state.sentenceBank || []).filter(
    s => s.charStart != null && s.charEnd != null
  );

  // Build streaming proposal text from sections (assembled in SECTION_ORDER)
  const streamingText = state.pipeline.status === 'generating' && Object.keys(state.pipeline.sections || {}).length > 0
    ? SECTION_ORDER.map(s => state.pipeline.sections[s] || '').filter(Boolean).join('\n\n')
    : null;

  const displayProposalStatus =
    state.pipeline.status === 'generating' ? 'generating'
    : state.pipeline.status === 'done' ? (state.proposalStatus || 'done')
    : state.proposalStatus;

  return (
    <div className="app-page screen-amber screen-section">
      <h2 className="screen-h2">Proposal Studio</h2>
      <SectionHeader
        icon="ti-file-text"
        title="Draft &amp; Grade"
        description="Review your study design, generate a proposal, and review rubric feedback."
        screenClass="screen-amber"
      />

      <div className="studio-layout">
        {/* Left column: proposal + revisions */}
        <FloatingTile variant="amber" className="floating-tile--fill screen-section">
          <ProposalPane
            agentMessage={displayProposalStatus === 'generating' ? agentMessage : ''}
            highlights={highlights}
            streamingText={streamingText}
          />
          <RevisionOverlay onRegrade={runGrade} />
        </FloatingTile>

        {/* Right column: ProjectIntelPanel stacked above RubricPane */}
        <div className="studio-right-col">
          <ProjectIntelPanel
            onConfirm={handleConfirm}
            refineEdits={refineEdits}
          />
          <FloatingTile variant="amber" className="floating-tile--fill">
            <RubricPane agentMessage={state.gradeStatus === 'loading' ? agentMessage : ''} />
          </FloatingTile>
        </div>
      </div>

      <FloatingTile variant="amber">
        <StatusActionBar
          leftLabel="Words"
          leftValue={state.wordCount?.total ? `${state.wordCount.total} total` : '—'}
          rightLabel="Advancement"
          rightValue={state.gradeResult?.advancement ? 'Pass' : 'Pending'}
        >
          <button
            className="btn-secondary"
            onClick={() => runGrade()}
            disabled={!state.proposalText || state.gradeStatus === 'loading'}
          >
            <i className="ti ti-refresh" aria-hidden="true" />
            Re-grade
          </button>
          <button
            className="btn-secondary"
            onClick={() => dispatch({ type: 'SET_SCREEN', payload: 'idea' })}
          >
            Back to Idea
          </button>
          <ExportButton />
        </StatusActionBar>
      </FloatingTile>
    </div>
  );
}
