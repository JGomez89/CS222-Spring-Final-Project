import { useCallback, useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { useProposal } from '../../../../context/ProposalContext.jsx';
import { apiClient } from '../../../../utils/api.js';
import { gapFromApiResult } from '../../../../utils/gapStatement.js';
import { createRefinementSession } from '../../../../utils/refinementTree/session.js';
import { restoreSessionFromStorage } from '../../../../utils/refinementTree/serialization.js';
import {
  registerChildNode,
  restoreCachedChild,
  restoreHistoricalBranch,
  persistSession,
  applyDeepeningResult,
  incrementGenerationAttempt,
  canRetryGeneration
} from '../../../../utils/refinementTree/navigation.js';
import { reconstructPICOFromPath } from '../../../../utils/refinementTree/picoReconstruction.js';
import { buildPhase2EntryPoint, transitionToPhase2Storage } from '../../../../utils/refinementTree/phase2Handoff.js';
import { attachRootNode } from '../../../../utils/refinementTree/session.js';
import { buildResearchCorpus } from '../../../../utils/researchCorpus.js';
import { SingleNodeDisplay } from './SingleNodeDisplay.jsx';

export function RefinementTreeWorkspace({ sessionId, rawIdea, studyType, therapeuticArea }) {
  const { state, setProjectIntel, updateGap, updatePico, setActiveTool } = useProposal();
  const [session, setSession] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [bootstrapping, setBootstrapping] = useState(true);

  const researchCorpus = state.projectIntel?.researchCorpus;

  const persist = useCallback((nextSession) => {
    persistSession(nextSession);
    setSession({ ...nextSession });
  }, []);

  const fetchNode = useCallback(async (picoElement, ancestorPath, targetNode) => {
    const pmids = researchCorpus?.pmids || [];
    const result = await apiClient.refinementNode({
      picoElement,
      ancestorPath,
      studyType,
      therapeuticArea,
      rawIdea,
      pmids
    });
    targetNode.mentorText = result.mentorText;
    targetNode.options = result.options;
    targetNode.generationAttempts = { ...targetNode.generationAttempts, node: 0 };
    return targetNode;
  }, [researchCorpus, studyType, therapeuticArea, rawIdea]);

  const bootstrapRoot = useCallback(async (existingSession) => {
    setBootstrapping(true);
    setError(null);
    try {
      let nextSession = existingSession;
      if (!nextSession) {
        nextSession = createRefinementSession({
          sessionId,
          therapeuticArea: therapeuticArea?.primary || '',
          studyType
        });
        attachRootNode(nextSession, {
          therapeuticArea: therapeuticArea?.primary || '',
          studyType,
          picoElement: 'P'
        });
      }

      const root = nextSession.rootNode;
      persist(nextSession);

      if (!root.mentorText) {
        setLoading(true);
        try {
          await fetchNode('P', [], root);
          persist(nextSession);
        } catch (err) {
          incrementGenerationAttempt(root, 'node');
          setError(err?.response?.data?.error || err.message || 'Failed to load refinement tree.');
          persist(nextSession);
        } finally {
          setLoading(false);
        }
      }
      // #region agent log
      fetch('http://127.0.0.1:7755/ingest/0c5d1790-428f-49b1-985a-586adafd85fb',{method:'POST',headers:{'Content-Type':'application/json','X-Debug-Session-Id':'0ea5cd'},body:JSON.stringify({sessionId:'0ea5cd',location:'RefinementTreeWorkspace.jsx:bootstrapRoot',message:'Bootstrap success',data:{rootNodeId:root.nodeId,optionsCount:root.options?.length||0,mentorTextLen:root.mentorText?.length||0,hadExisting:!!existingSession},timestamp:Date.now(),hypothesisId:'H3-H4'})}).catch(()=>{});
      // #endregion
    } catch (err) {
      setError(err?.response?.data?.error || err.message || 'Failed to load refinement tree.');
      // #region agent log
      fetch('http://127.0.0.1:7755/ingest/0c5d1790-428f-49b1-985a-586adafd85fb',{method:'POST',headers:{'Content-Type':'application/json','X-Debug-Session-Id':'0ea5cd'},body:JSON.stringify({sessionId:'0ea5cd',location:'RefinementTreeWorkspace.jsx:bootstrapRoot',message:'Bootstrap failed',data:{error:err?.response?.data?.error||err.message},timestamp:Date.now(),hypothesisId:'H2-H3',runId:'post-fix'})}).catch(()=>{});
      // #endregion
    } finally {
      setBootstrapping(false);
    }
  }, [sessionId, studyType, therapeuticArea, fetchNode, persist]);

  useEffect(() => {
    async function init() {
      if (!researchCorpus?.pmids?.length) {
        try {
          const research = await apiClient.noveltyResearch({
            pico: state.pico,
            studyType,
            therapeuticArea,
            rawIdea
          });
          if (!research.llmFallback) {
            setProjectIntel({ researchCorpus: buildResearchCorpus(research) });
          }
        } catch {
          /* corpus refresh optional on restore */
        }
      }
      const restored = restoreSessionFromStorage(sessionId);
      // #region agent log
      fetch('http://127.0.0.1:7755/ingest/0c5d1790-428f-49b1-985a-586adafd85fb',{method:'POST',headers:{'Content-Type':'application/json','X-Debug-Session-Id':'0ea5cd'},body:JSON.stringify({sessionId:'0ea5cd',location:'RefinementTreeWorkspace.jsx:init',message:'Init start',data:{sessionId,restored:!!restored,corpusPmids:researchCorpus?.pmids?.length||0},timestamp:Date.now(),hypothesisId:'H1-H3'})}).catch(()=>{});
      // #endregion
      bootstrapRoot(restored);
    }
    init();
  }, [sessionId]);

  async function handleAdvance(optionIndex, deepeningIndex) {
    if (!session) return;
    const node = session.currentActiveNode;
    const childKey = `${optionIndex}_${deepeningIndex != null ? deepeningIndex : 'none'}`;
    const cached = node.childNodes.get(childKey);

    setLoading(true);
    setError(null);
    try {
      if (cached) {
        restoreCachedChild(session, node, optionIndex, deepeningIndex);
        persist(session);
        return;
      }

      const child = registerChildNode(session, node, optionIndex, deepeningIndex, {
        mentorText: '',
        options: []
      });
      await fetchNode(child.picoElement, child.ancestorPath, child);
      persist(session);
    } catch (err) {
      incrementGenerationAttempt(node, 'node');
      setError(err?.response?.data?.error || err.message || 'Generation failed.');
    } finally {
      setLoading(false);
    }
  }

  async function handleDeepen() {
    const node = session.currentActiveNode;
    if (node.deepening !== undefined) return node.deepening;

    const option = node.options[node.studentChoice?.optionIndex];
    if (!option) return null;

    try {
      const { deepening } = await apiClient.refinementDeepening({
        chosenOptionLabel: option.label,
        picoElement: node.picoElement,
        ancestorPath: node.ancestorPath,
        studyType,
        therapeuticArea
      });
      applyDeepeningResult(node, deepening);
      persist(session);
      return deepening;
    } catch (err) {
      incrementGenerationAttempt(node, 'deepening');
      setError(err?.response?.data?.error || err.message || 'Deepening failed.');
      return undefined;
    }
  }

  async function handleRetry() {
    const node = session.currentActiveNode;
    if (!canRetryGeneration(node, 'node')) return;
    setLoading(true);
    setError(null);
    try {
      await fetchNode(node.picoElement, node.ancestorPath, node);
      persist(session);
    } catch (err) {
      incrementGenerationAttempt(node, 'node');
      setError(err?.response?.data?.error || err.message);
    } finally {
      setLoading(false);
    }
  }

  function handleRestoreBranch(nodeId) {
    restoreHistoricalBranch(session, nodeId);
    const targetNode = session.allVisitedNodes.get(nodeId);
    if (targetNode) {
      const { pico } = reconstructPICOFromPath(session.rootNode, targetNode);
      updatePico(pico);
    }
    persist(session);
  }

  function handleNoveltyComplete({ noveltyCheck, gap }) {
    setProjectIntel({
      checks: { novelty: noveltyCheck },
      researchCorpus
    });
    if (gap) updateGap(gap);
    const { pico } = reconstructPICOFromPath(session.rootNode);
    updatePico(pico);
  }

  function handlePhase2Ready() {
    const { pico } = reconstructPICOFromPath(session.rootNode);
    const noveltyCheck = state.projectIntel?.checks?.novelty;
    const entry = buildPhase2EntryPoint(session, noveltyCheck);
    entry.pico = { ...entry.pico, ...pico };
    transitionToPhase2Storage(session, entry);
    updatePico(pico);
    setActiveTool('templateMatcher');
  }

  // #region agent log
  fetch('http://127.0.0.1:7755/ingest/0c5d1790-428f-49b1-985a-586adafd85fb',{method:'POST',headers:{'Content-Type':'application/json','X-Debug-Session-Id':'0ea5cd'},body:JSON.stringify({sessionId:'0ea5cd',location:'RefinementTreeWorkspace.jsx:render',message:'Render state',data:{bootstrapping,hasSession:!!session,loading,error:error||null,optionsCount:session?.currentActiveNode?.options?.length||0},timestamp:Date.now(),hypothesisId:'H2-H5'})}).catch(()=>{});
  // #endregion

  if (bootstrapping && !session) {
    return (
      <div className="flex items-center gap-2 py-12 text-[11px]" style={{ color: 'var(--tnx-text-secondary)' }}>
        <Loader2 size={16} className="animate-spin" />
        Loading refinement session…
      </div>
    );
  }

  if (!session) {
    return (
      <div className="rounded border px-4 py-6" style={{ borderColor: 'var(--tnx-warn-border)', background: 'var(--tnx-warn-bg)' }}>
        <p className="text-[12px] font-medium" style={{ color: 'var(--tnx-warn-text)' }}>
          Could not load refinement tree
        </p>
        <p className="mt-2 text-[11px]" style={{ color: 'var(--tnx-warn-text)' }}>
          {error || 'Session failed to initialize. Check that the API server is running.'}
        </p>
        <button
          type="button"
          onClick={() => bootstrapRoot(restoreSessionFromStorage(sessionId))}
          className="mt-3 rounded px-3 py-1.5 text-[11px] font-medium"
          style={{ background: 'var(--tnx-blue)', color: 'var(--tnx-blue-text)' }}
        >
          Retry
        </button>
      </div>
    );
  }

  return (
    <SingleNodeDisplay
      session={session}
      node={session.currentActiveNode}
      loading={loading}
      error={error}
      onAdvance={handleAdvance}
      onDeepen={handleDeepen}
      onRetry={handleRetry}
      onRestoreBranch={handleRestoreBranch}
      onPersist={() => persist(session)}
      researchCorpus={researchCorpus}
      rawIdea={rawIdea}
      studyType={studyType}
      therapeuticArea={therapeuticArea}
      onNoveltyComplete={handleNoveltyComplete}
      onPhase2Ready={handlePhase2Ready}
      onPivot={{
        onGenerate: (body) => apiClient.generatePivot(body),
        onPreview: (body) => apiClient.previewPivot(body),
        onCommit: async (variant) => {
          updatePico({
            population: variant.population,
            exposure: variant.exposure,
            comparator: variant.comparator,
            outcome: variant.outcome
          });
        }
      }}
    />
  );
}
