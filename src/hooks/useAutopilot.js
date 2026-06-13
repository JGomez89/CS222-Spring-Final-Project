/**
 * useAutopilot — orchestrates the full end-to-end autopilot sequence.
 *
 * Sequence:
 *   Phase 1a — idea:           Extract PICO → wait for keyword extraction
 *   Phase 1b — idea-validate:  Validate PICO (novelty check) → wait for novelty done
 *   Phase 2  — studio-prepare: wait for pipeline to reach 'awaiting-confirm'
 *   Phase 3  — studio-intel:   Run anchor-paper reasoning → enrich design spec fields
 *   Phase 4  — studio-generate: 3s countdown → auto-confirm design spec → wait for pipeline 'done'
 *   Phase 5  — studio-grade:   grade proposal → wait for gradeStatus 'done'
 *   Phase 6  — studio-loop:    increment iteration → reset pipeline → loop back to Phase 2
 *
 * The hook exposes:
 *   start(callbacks)   — begin autopilot. callbacks: { onExtract, onValidate }
 *   pause()            — request pause after current operation completes
 *   resume(callbacks)  — resume from current phase
 *
 * Pause is checked at every phase boundary. Operations already in-flight are never interrupted.
 *
 * Blocker handling: if the proposed design spec fails C18/C20, autopilot pauses and
 * sets phase to null so the user can fix manually.
 *
 * onFillIntel, onConfirm, and onGrade are registered by StudioScreen via autopilotCallbacksRef.
 */

import { useCallback, useEffect, useRef } from 'react';
import { useApp, useAutopilotCallbacksRef } from '../context/AppContext.jsx';
import { runAutoFailGate } from '../utils/autoFailGate.js';

const WAIT_TIMEOUT_MS = 180_000; // 3 minutes per phase
const WAIT_POLL_MS = 300;
const AUTO_CONFIRM_DELAY_MS = 3000; // 3-second countdown before auto-confirming

// ---------------------------------------------------------------------------
// waitFor — polls a stateRef until predicate returns true or timeout
// ---------------------------------------------------------------------------

function makeWaitFor(stateRef, pausedRef) {
  return function waitFor(predicate, timeout = WAIT_TIMEOUT_MS) {
    return new Promise((resolve, reject) => {
      const start = Date.now();
      const tick = () => {
        if (pausedRef.current) {
          resolve('paused');
          return;
        }
        const s = stateRef.current;
        if (predicate(s)) {
          resolve('ok');
          return;
        }
        if (Date.now() - start > timeout) {
          reject(new Error('Autopilot waitFor timeout'));
          return;
        }
        setTimeout(tick, WAIT_POLL_MS);
      };
      tick();
    });
  };
}

// ---------------------------------------------------------------------------
// sleep — interruptible by pause
// ---------------------------------------------------------------------------

function makeSleep(pausedRef) {
  return function sleep(ms) {
    return new Promise((resolve) => {
      const start = Date.now();
      const tick = () => {
        if (pausedRef.current) { resolve('paused'); return; }
        if (Date.now() - start >= ms) { resolve('ok'); return; }
        setTimeout(tick, 100);
      };
      tick();
    });
  };
}

// ---------------------------------------------------------------------------
// Hook
// ---------------------------------------------------------------------------

export function useAutopilot() {
  const { state, dispatch } = useApp();
  const studioCallbacksRef = useAutopilotCallbacksRef();

  // Stable ref to latest state — avoids stale closure in async sequences
  const stateRef = useRef(state);
  useEffect(() => { stateRef.current = state; }, [state]);

  // Pause flag ref — read by waitFor/sleep without closure staleness
  const pausedRef = useRef(false);

  // Callback refs — set by start() so the async sequence always calls latest version
  const callbacksRef = useRef(null);

  // Running flag — prevents double-start
  const runningRef = useRef(false);

  // ---------------------------------------------------------------------------
  // pause / resume
  // ---------------------------------------------------------------------------

  const pause = useCallback(() => {
    pausedRef.current = true;
    dispatch({ type: 'SET_AUTOPILOT', payload: { paused: true } });
  }, [dispatch]);

  const resume = useCallback((callbacks) => {
    if (!stateRef.current.autopilot.active) return;
    pausedRef.current = false;
    if (callbacks) callbacksRef.current = callbacks;
    dispatch({ type: 'SET_AUTOPILOT', payload: { paused: false } });
    // Re-enter the sequence from the current phase
    _runFromCurrentPhase();
  }, [dispatch]); // eslint-disable-line react-hooks/exhaustive-deps

  // ---------------------------------------------------------------------------
  // Internal — stop autopilot cleanly
  // ---------------------------------------------------------------------------

  function _stop(reason = 'paused') {
    runningRef.current = false;
    dispatch({ type: 'SET_AUTOPILOT', payload: { active: false, paused: false, phase: null } });
    console.info(`[autopilot] stopped (${reason})`);
  }

  // ---------------------------------------------------------------------------
  // Internal — full sequence runner
  // ---------------------------------------------------------------------------

  async function _run(callbacks) {
    if (runningRef.current) return;
    runningRef.current = true;
    pausedRef.current = false;

    const waitFor = makeWaitFor(stateRef, pausedRef);
    const sleep = makeSleep(pausedRef);
    const { onExtract, onValidate } = callbacks;
    // onFillIntel, onConfirm, and onGrade are registered by StudioScreen via autopilotCallbacksRef
    const getOnFillIntel = () => studioCallbacksRef.current?.onFillIntel;
    const getOnConfirm = () => studioCallbacksRef.current?.onConfirm;
    const getOnGrade = () => studioCallbacksRef.current?.onGrade;

    dispatch({ type: 'SET_AUTOPILOT', payload: { active: true, paused: false, phase: 'idea' } });

    try {
      // -----------------------------------------------------------------------
      // Phase 1a — idea: Extract PICO
      // -----------------------------------------------------------------------
      if (!stateRef.current.ideaInput.trim()) {
        console.warn('[autopilot] ideaInput is empty — aborting');
        _stop('no-idea-input');
        return;
      }

      // Extract PICO (calls IdeaScreen's handleExtract)
      await onExtract();
      if (pausedRef.current) { _stop(); return; }

      // Wait for keywords to finish (keyword extraction is triggered inside handleExtract)
      const kwResult = await waitFor(s => s.keywordStatus !== 'extracting');
      if (kwResult === 'paused') { _stop(); return; }

      if (pausedRef.current) { _stop(); return; }

      // -----------------------------------------------------------------------
      // Phase 1b — idea-validate: Validate PICO
      // -----------------------------------------------------------------------
      dispatch({ type: 'SET_AUTOPILOT', payload: { phase: 'idea-validate' } });

      // Pass fresh pico + therapeuticArea from stateRef so handleValidate
      // doesn't silently bail on the stale-closure snapshot it closed over.
      const freshPico = stateRef.current.pico;
      const freshArea = stateRef.current.therapeuticArea;
      await onValidate(freshPico, freshArea);
      if (pausedRef.current) { _stop(); return; }

      // Wait for novelty to complete
      const noveltyResult = await waitFor(s => s.novelty?.status === 'done' || s.novelty?.status === 'error');
      if (noveltyResult === 'paused') { _stop(); return; }
      if (stateRef.current.novelty?.status === 'error') {
        console.warn('[autopilot] novelty check failed — pausing');
        dispatch({ type: 'SET_AUTOPILOT', payload: { paused: true, phase: null } });
        runningRef.current = false;
        return;
      }

      // Navigate to studio
      dispatch({ type: 'SET_SCREEN', payload: 'studio' });
      if (pausedRef.current) { _stop(); return; }

      // -----------------------------------------------------------------------
      // Loop: prepare → intel → generate → grade → repeat
      // -----------------------------------------------------------------------
      while (true) {
        if (pausedRef.current) { _stop(); return; }

        // -----------------------------------------------------------------------
        // Phase 2 — Studio prepare: wait for pipeline awaiting-confirm
        // -----------------------------------------------------------------------
        dispatch({ type: 'SET_AUTOPILOT', payload: { phase: 'studio-prepare' } });

        // StudioScreen's useEffect triggers runPrepare() automatically on studio entry
        // when pipeline.status === 'idle'. On loop iterations we reset it to 'idle' below.
        const prepResult = await waitFor(
          s => s.pipeline.status === 'awaiting-confirm' || s.pipeline.status === 'error'
        );
        if (prepResult === 'paused') { _stop(); return; }
        if (stateRef.current.pipeline.status === 'error') {
          console.warn('[autopilot] prepare failed — pausing');
          dispatch({ type: 'SET_AUTOPILOT', payload: { paused: true, phase: null } });
          runningRef.current = false;
          return;
        }

        if (pausedRef.current) { _stop(); return; }

        // -----------------------------------------------------------------------
        // Phase 3 — studio-intel: anchor-paper reasoning to enrich design spec
        // -----------------------------------------------------------------------
        dispatch({ type: 'SET_AUTOPILOT', payload: { phase: 'studio-intel' } });

        const onFillIntel = getOnFillIntel();
        if (onFillIntel) {
          const proposedSpecForIntel = stateRef.current.pipeline.proposedDesignSpec;
          await onFillIntel(proposedSpecForIntel);
          if (pausedRef.current) { _stop(); return; }
        } else {
          console.warn('[autopilot] onFillIntel not registered — skipping intel enrichment');
        }

        // Brief pause so UI can render updated spec fields before countdown
        await sleep(400);
        if (pausedRef.current) { _stop(); return; }

        // -----------------------------------------------------------------------
        // Phase 4 — studio-generate: 3-second auto-confirm countdown
        // -----------------------------------------------------------------------
        dispatch({ type: 'SET_AUTOPILOT', payload: { phase: 'studio-generate' } });

        // Check for blockers on the (potentially enriched) proposed spec
        const proposedSpec = stateRef.current.pipeline.proposedDesignSpec;
        const gate = runAutoFailGate(proposedSpec);
        if (!gate.pass) {
          console.warn('[autopilot] design spec has blockers — pausing for manual fix', gate.blockers);
          dispatch({ type: 'SET_AUTOPILOT', payload: { paused: true, phase: null } });
          runningRef.current = false;
          return;
        }

        // 3-second countdown — interruptible by pause
        const countdownResult = await sleep(AUTO_CONFIRM_DELAY_MS);
        if (countdownResult === 'paused' || pausedRef.current) { _stop(); return; }

        // Auto-confirm with proposed spec (onConfirm triggers runGenerate)
        const onConfirm = getOnConfirm();
        if (!onConfirm) {
          console.warn('[autopilot] onConfirm not registered — pausing');
          dispatch({ type: 'SET_AUTOPILOT', payload: { paused: true, phase: null } });
          runningRef.current = false;
          return;
        }
        await onConfirm({ ...proposedSpec, confirmed: true });

        // Wait for generation to complete
        const genResult = await waitFor(
          s => s.pipeline.status === 'done' || s.pipeline.status === 'error'
        );
        if (genResult === 'paused') { _stop(); return; }
        if (stateRef.current.pipeline.status === 'error') {
          console.warn('[autopilot] generation failed — pausing');
          dispatch({ type: 'SET_AUTOPILOT', payload: { paused: true, phase: null } });
          runningRef.current = false;
          return;
        }

        if (pausedRef.current) { _stop(); return; }

        // -----------------------------------------------------------------------
        // Phase 5 — Studio grade
        // -----------------------------------------------------------------------
        dispatch({ type: 'SET_AUTOPILOT', payload: { phase: 'studio-grade' } });

        const onGrade = getOnGrade();
        if (!onGrade) {
          console.warn('[autopilot] onGrade not registered — pausing');
          dispatch({ type: 'SET_AUTOPILOT', payload: { paused: true, phase: null } });
          runningRef.current = false;
          return;
        }
        await onGrade(stateRef.current.proposalText);

        const gradeResult = await waitFor(
          s => s.gradeStatus === 'done' || s.gradeStatus === 'error'
        );
        if (gradeResult === 'paused') { _stop(); return; }

        if (pausedRef.current) { _stop(); return; }

        // -----------------------------------------------------------------------
        // Phase 6 — Loop: increment iteration, reset pipeline for next round
        // -----------------------------------------------------------------------
        dispatch({ type: 'SET_AUTOPILOT', payload: { phase: 'studio-loop' } });
        dispatch({ type: 'INCREMENT_ITERATION' });

        // Brief pause between iterations so UI can update
        await sleep(800);
        if (pausedRef.current) { _stop(); return; }

        // Reset pipeline to idle — StudioScreen's useEffect will re-trigger runPrepare
        dispatch({
          type: 'SET_PIPELINE',
          payload: {
            status: 'idle',
            corpusId: null,
            proposedDesignSpec: null,
            confirmedDesignSpec: null,
            autoFailPreview: null,
            activePass: -1,
            cag: null,
            sections: {},
            ledger: null,
            autofail: null,
            structuralRubric: null
          }
        });
        dispatch({ type: 'SET_GRADE_STATUS', payload: 'idle' });
      }
    } catch (err) {
      console.error('[autopilot] unhandled error:', err);
      _stop('error');
    }
  }

  // Separate entry for resume — re-enters from current phase
  async function _runFromCurrentPhase() {
    // For now resume re-runs the full loop from studio-prepare
    // (idea phase is already done if we're resuming mid-studio)
    const callbacks = callbacksRef.current;
    if (!callbacks) return;

    const phase = stateRef.current.autopilot.phase;
    if (!phase || phase === 'idea') {
      // Full restart
      await _run(callbacks);
    } else {
      // Already in studio — skip idea phase, re-enter loop
      runningRef.current = true;
      pausedRef.current = false;
      dispatch({ type: 'SET_AUTOPILOT', payload: { active: true, paused: false, phase: 'studio-prepare' } });
      dispatch({
        type: 'SET_PIPELINE',
        payload: { status: 'idle' }
      });
      await _run(callbacks);
    }
  }

  // ---------------------------------------------------------------------------
  // Public — start
  // ---------------------------------------------------------------------------

  const start = useCallback((callbacks) => {
    callbacksRef.current = callbacks;
    _run(callbacks);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  return {
    active: state.autopilot.active,
    paused: state.autopilot.paused,
    phase: state.autopilot.phase,
    start,
    pause,
    resume
  };
}
