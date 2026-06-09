import { useCallback, useEffect, useRef } from 'react';
import { useProposal } from '../context/ProposalContext.jsx';
import { apiClient } from '../utils/api.js';
import { adaptPicoFields, studyTypeToModule } from '../utils/picoAdapter.js';
import {
  mergeFeasibilityCheck,
  deriveDesignReadiness,
  buildTemporalSpecificityPayload
} from '../utils/projectIntelHelpers.js';
import { assembleProposalText } from '../utils/proposalText.js';
import {
  getProjectComponentFingerprint,
  getDesignReadinessFingerprint,
  getTemporalFingerprint
} from '../utils/projectIntelTriggers.js';

const DEBOUNCE_FAST_MS = 600;

export function useProjectIntelChecks() {
  const { state, setProjectIntel } = useProposal();
  const stateRef = useRef(state);
  stateRef.current = state;

  const fastTimer = useRef(null);
  const temporalTimer = useRef(null);
  const runningFast = useRef(false);
  const runningSlow = useRef(false);

  const runFastChecksRef = useRef(null);
  const runSlowChecksRef = useRef(null);
  const runRubricCheckRef = useRef(null);
  const runTemporalChecksRef = useRef(null);

  runFastChecksRef.current = async () => {
    const current = stateRef.current;
    if (!current.studyType) return;

    runningFast.current = true;
    setProjectIntel({ checksRunning: { fast: true, slow: runningSlow.current } });

    const pico = adaptPicoFields(current);
    const studyType = studyTypeToModule(current.studyType);

    try {
      const [coherencyRes, codesRes, specificityRes] = await Promise.all([
        apiClient.panelCoherency({ pico, studyType }),
        apiClient.panelCodeValidity({
          outcome: pico.outcome,
          studyType: current.studyType,
          pico
        }),
        apiClient.panelSpecificity({ pico, studyType: current.studyType })
      ]);

      const coherency = coherencyRes.check;
      const specificity = specificityRes.check;
      const summaryRes = await apiClient.panelSummary({
        pico,
        coherencyCriteria: coherency?.criteria || [],
        specificityDimensions: specificity?.dimensions || []
      });

      const existingFeasibility = current.projectIntel.checks.feasibility;
      const feasibility = mergeFeasibilityCheck({
        codeLayer: codesRes.layer,
        rarityLayer: existingFeasibility?.layers?.rarityEstimate,
        pico,
        trinetxPatientN: current.projectIntel.trinetxPatientN
      });

      const designReadiness =
        current.activePhase >= 2
          ? deriveDesignReadiness(current)
          : current.projectIntel.checks.designReadiness;

      setProjectIntel({
        summary: summaryRes.summary,
        checks: { coherency, specificity, feasibility, designReadiness },
        checksRunAt: Date.now(),
        checksRunning: { fast: false, slow: runningSlow.current }
      });
    } catch {
      setProjectIntel({ checksRunning: { fast: false, slow: runningSlow.current } });
    } finally {
      runningFast.current = false;
    }
  };

  runTemporalChecksRef.current = async () => {
    const current = stateRef.current;
    if (current.activePhase < 2) return;

    const payload = buildTemporalSpecificityPayload(current);
    try {
      const result = await apiClient.panelTemporalSpecificity(payload);
      setProjectIntel({ checks: { temporalSpecificity: result.check } });
    } catch {
      /* keep prior temporal check */
    }
  };

  runSlowChecksRef.current = async () => {
    const current = stateRef.current;
    if (!current.studyType) return;

    runningSlow.current = true;
    setProjectIntel({ checksRunning: { fast: runningFast.current, slow: true } });

    const pico = adaptPicoFields(current);

    try {
      const [rarityRes, noveltyRes] = await Promise.all([
        apiClient.panelRarity({ pico }),
        apiClient.panelNovelty({
          pico: current.pico,
          studyType: current.studyType,
          therapeuticArea: current.therapeuticArea,
          rawIdea: current.rawIdea,
          existingPriorWork: current.projectIntel?.checks?.novelty?.priorWork || [],
          confidence: 'stale'
        })
      ]);

      const codeLayer = current.projectIntel.checks.feasibility?.layers?.codeValidity;
      const feasibility = mergeFeasibilityCheck({
        codeLayer,
        rarityLayer: rarityRes.layer,
        pico,
        trinetxPatientN: current.projectIntel.trinetxPatientN
      });

      setProjectIntel({
        checks: { novelty: noveltyRes.check, feasibility },
        checksRunning: { fast: runningFast.current, slow: false }
      });
    } catch {
      setProjectIntel({ checksRunning: { fast: runningFast.current, slow: false } });
    } finally {
      runningSlow.current = false;
    }
  };

  runRubricCheckRef.current = async () => {
    const current = stateRef.current;
    const text = assembleProposalText(current);
    if (!text.trim() || current.activePhase < 3) return;

    const result = await apiClient.panelRubric({
      proposalText: text,
      studyType: current.studyType,
      pico: adaptPicoFields(current)
    });
    setProjectIntel({ checks: { rubric: result.check } });
  };

  const runFastChecks = useCallback(() => runFastChecksRef.current?.(), []);
  const runSlowChecks = useCallback(() => runSlowChecksRef.current?.(), []);
  const runRubricCheck = useCallback(() => runRubricCheckRef.current?.(), []);
  const runTemporalChecks = useCallback(() => runTemporalChecksRef.current?.(), []);

  const forceRunAllChecks = useCallback(async () => {
    clearTimeout(fastTimer.current);
    clearTimeout(temporalTimer.current);
    await runFastChecksRef.current?.();
    await runTemporalChecksRef.current?.();
    await runSlowChecksRef.current?.();
    await runRubricCheckRef.current?.();
  }, []);

  const projectFingerprint = getProjectComponentFingerprint(state);
  useEffect(() => {
    if (!state.studyType) return undefined;
    clearTimeout(fastTimer.current);
    fastTimer.current = setTimeout(() => {
      runFastChecksRef.current?.();
    }, DEBOUNCE_FAST_MS);
    return () => clearTimeout(fastTimer.current);
  }, [projectFingerprint]);

  const temporalFingerprint = getTemporalFingerprint(state);
  useEffect(() => {
    if (state.activePhase < 2) return undefined;
    clearTimeout(temporalTimer.current);
    temporalTimer.current = setTimeout(() => {
      runTemporalChecksRef.current?.();
    }, DEBOUNCE_FAST_MS);
    return () => clearTimeout(temporalTimer.current);
  }, [temporalFingerprint, state.activePhase]);

  const designFingerprint = getDesignReadinessFingerprint(state);
  useEffect(() => {
    if (state.activePhase < 2) return;
    setProjectIntel({ checks: { designReadiness: deriveDesignReadiness(state) } });
  }, [designFingerprint, setProjectIntel]);

  return {
    forceRunAllChecks,
    runFastChecks,
    runSlowChecks,
    runRubricCheck,
    runTemporalChecks
  };
}
