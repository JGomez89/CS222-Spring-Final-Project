/**
 * useProposalPipeline — orchestrates prepare + confirm + generate.
 *
 * Usage:
 *   const { runPrepare, runGenerate, abort } = useProposalPipeline();
 */

import { useCallback, useRef } from 'react';
import { useApp } from '../context/AppContext.jsx';
import { prepareProposal, generateProposalStream } from '../utils/api.js';
import { buildProposalInput } from '../utils/proposalInput.js';

export function useProposalPipeline() {
  const { state, dispatch } = useApp();
  const abortRef = useRef(false);

  const runPrepare = useCallback(async () => {
    abortRef.current = false;
    dispatch({ type: 'SET_PIPELINE', payload: { status: 'preparing' } });
    dispatch({ type: 'SET_PROPOSAL_STATUS', payload: 'idle' });

    try {
      const input = buildProposalInput(state);
      const result = await prepareProposal(input);
      if (abortRef.current) return;

      dispatch({ type: 'SET_PIPELINE_PREP', payload: result });
    } catch (err) {
      console.error('[useProposalPipeline] prepare failed:', err);
      dispatch({ type: 'SET_PIPELINE', payload: { status: 'error' } });
    }
  }, [state, dispatch]);

  const runGenerate = useCallback(async (confirmedDesignSpec) => {
    abortRef.current = false;
    const { corpusId, proposedDesignSpec } = state.pipeline;
    const input = buildProposalInput(state);

    dispatch({ type: 'SET_PIPELINE', payload: { status: 'generating', confirmedDesignSpec } });
    dispatch({ type: 'SET_PROPOSAL_STATUS', payload: 'generating' });

    const spec = { ...confirmedDesignSpec, confirmed: true };

    try {
      await generateProposalStream(
        {
          corpusId,
          input,
          confirmedDesignSpec: spec,
          includeBroaderImpacts: true
        },
        (event) => {
          if (abortRef.current) return;

          // Handle autofail halt
          if (event.type === 'autofail' && event.halted) {
            dispatch({ type: 'SET_PIPELINE_EVENT', payload: event });
            dispatch({ type: 'SET_PIPELINE', payload: { status: 'error' } });
            dispatch({ type: 'SET_PROPOSAL_STATUS', payload: 'error' });
            abortRef.current = true;
            return;
          }

          dispatch({ type: 'SET_PIPELINE_EVENT', payload: event });
        }
      );
    } catch (err) {
      console.error('[useProposalPipeline] generate failed:', err);
      dispatch({ type: 'SET_PIPELINE', payload: { status: 'error' } });
      dispatch({ type: 'SET_PROPOSAL_STATUS', payload: 'error' });
    }
  }, [state, dispatch]);

  const abort = useCallback(() => {
    abortRef.current = true;
  }, []);

  return { runPrepare, runGenerate, abort };
}
