import { useRef, useState } from 'react';
import { useProposal } from '../context/ProposalContext.jsx';
import { getNextHandsOffStep, runHandsOffFromStep } from './useHandsOff.js';

export function useHandsOffControl() {
  const {
    state,
    setAiMode,
    setStudyType,
    startHandsOff,
    pauseHandsOff,
    stopHandsOff,
    updateField,
    updatePico,
    updateTherapeuticArea,
    updateStep3Answer,
    markStepComplete,
    setActiveStep
  } = useProposal();

  const abortRef = useRef(null);
  const [handsOffError, setHandsOffError] = useState('');

  async function executeHandsOffStep(startStep) {
    abortRef.current = new AbortController();
    startHandsOff();
    setHandsOffError('');

    try {
      const pausedStep = await runHandsOffFromStep(startStep, state, {
        setStudyType,
        updateField,
        updatePico,
        updateTherapeuticArea,
        updateStep3Answer,
        markStepComplete,
        setActiveStep,
        signal: abortRef.current.signal
      });
      if (pausedStep) {
        pauseHandsOff(pausedStep);
      } else {
        stopHandsOff();
      }
    } catch (err) {
      if (err.name === 'CanceledError' || err.code === 'ERR_CANCELED') {
        stopHandsOff();
      } else {
        setHandsOffError(err.message || 'Hands-off mode failed.');
        pauseHandsOff(state.activeStep);
      }
    } finally {
      abortRef.current = null;
    }
  }

  function handleStartHandsOff() {
    if (!state.rawIdea.trim()) {
      setHandsOffError('Enter a research idea in Step 2 first.');
      return;
    }
    setHandsOffError('');
    setAiMode('hands-off');
    const next = state.handsOffPausedAtStep
      ? getNextHandsOffStep(state.handsOffPausedAtStep, state.completedSteps)
      : getNextHandsOffStep(null, state.completedSteps);
    executeHandsOffStep(next || 1);
  }

  function handleStop() {
    abortRef.current?.abort();
    stopHandsOff();
  }

  return {
    state,
    handsOffError,
    handleStartHandsOff,
    handleStop
  };
}
