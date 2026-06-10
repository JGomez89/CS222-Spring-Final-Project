import { useState } from 'react';
import { Loader2 } from 'lucide-react';
import { useProposal } from '../../../context/ProposalContext.jsx';
import { ToolShell } from '../../shared/ToolShell.jsx';
import { apiClient } from '../../../utils/api.js';
import { isProjectSetupConfirmed, isProjectSetupReady } from '../../../utils/projectSetup.js';
import { ProjectSetupFocus } from './ProjectSetupFocus.jsx';
import { RefinementTreeWorkspace } from './refinement/RefinementTreeWorkspace.jsx';
import { createRefinementSession, saveSession } from '../../../utils/refinementTree/session.js';
import { buildResearchCorpus } from '../../../utils/researchCorpus.js';

export function PicoBuilderWorkspace() {
  const { state, updateField, updateTherapeuticArea, setStudyType, setProjectIntel } = useProposal();
  const [confirming, setConfirming] = useState(false);
  const [bootstrapError, setBootstrapError] = useState('');

  const setupConfirmed = isProjectSetupConfirmed(state);
  const sessionId = state.refinementSessionId;

  // #region agent log
  fetch('http://127.0.0.1:7755/ingest/0c5d1790-428f-49b1-985a-586adafd85fb',{method:'POST',headers:{'Content-Type':'application/json','X-Debug-Session-Id':'0ea5cd'},body:JSON.stringify({sessionId:'0ea5cd',location:'PicoBuilderWorkspace.jsx:render',message:'PicoBuilder render branch',data:{setupConfirmed,sessionId:sessionId||null,projectSetupConfirmed:state.projectSetupConfirmed,builderStage:state.builderStage},timestamp:Date.now(),hypothesisId:'H1-H5'})}).catch(()=>{});
  // #endregion

  const handleStudyTypeSelect = (typeId) => {
    if (setupConfirmed) return;
    setStudyType(typeId);
  };

  const handleTherapeuticAreaChange = (payload) => {
    if (setupConfirmed) return;
    updateTherapeuticArea(payload);
  };

  const handleRawIdeaChange = (value) => {
    if (setupConfirmed) return;
    updateField('rawIdea', value);
  };

  const handleStartRefinement = async () => {
    setConfirming(true);
    setBootstrapError('');
    try {
      const newSessionId = crypto.randomUUID();
      const session = createRefinementSession({
        sessionId: newSessionId,
        therapeuticArea: state.therapeuticArea?.primary || '',
        studyType: state.studyType
      });
      saveSession(session);

      try {
        const research = await apiClient.noveltyResearch({
          pico: state.pico,
          studyType: state.studyType,
          therapeuticArea: state.therapeuticArea,
          rawIdea: state.rawIdea
        });
        if (!research.llmFallback) {
          const corpus = buildResearchCorpus(research);
          setProjectIntel({ researchCorpus: corpus });
        }
      } catch (researchErr) {
        // #region agent log
        fetch('http://127.0.0.1:7755/ingest/0c5d1790-428f-49b1-985a-586adafd85fb',{method:'POST',headers:{'Content-Type':'application/json','X-Debug-Session-Id':'0ea5cd'},body:JSON.stringify({sessionId:'0ea5cd',location:'PicoBuilderWorkspace.jsx:handleStartRefinement',message:'Research failed but continuing',data:{error:researchErr?.response?.data?.error||researchErr.message},timestamp:Date.now(),hypothesisId:'H2',runId:'post-fix'})}).catch(()=>{});
        // #endregion
      }

      updateField('projectSetupConfirmed', true);
      updateField('refinementSessionId', newSessionId);
      // #region agent log
      fetch('http://127.0.0.1:7755/ingest/0c5d1790-428f-49b1-985a-586adafd85fb',{method:'POST',headers:{'Content-Type':'application/json','X-Debug-Session-Id':'0ea5cd'},body:JSON.stringify({sessionId:'0ea5cd',location:'PicoBuilderWorkspace.jsx:handleStartRefinement',message:'Setup bootstrap success',data:{newSessionId,corpusPmids:state.projectIntel?.researchCorpus?.pmids?.length||0},timestamp:Date.now(),hypothesisId:'H2',runId:'post-fix'})}).catch(()=>{});
      // #endregion
    } catch (err) {
      // #region agent log
      fetch('http://127.0.0.1:7755/ingest/0c5d1790-428f-49b1-985a-586adafd85fb',{method:'POST',headers:{'Content-Type':'application/json','X-Debug-Session-Id':'0ea5cd'},body:JSON.stringify({sessionId:'0ea5cd',location:'PicoBuilderWorkspace.jsx:handleStartRefinement',message:'Setup bootstrap failed',data:{error:err?.response?.data?.error||err.message},timestamp:Date.now(),hypothesisId:'H2'})}).catch(()=>{});
      // #endregion
      setBootstrapError(err?.response?.data?.error || err.message || 'Failed to start refinement.');
    } finally {
      setConfirming(false);
    }
  };

  if (!setupConfirmed) {
    return (
      <ToolShell title="PICO Builder" phase={1}>
        <ProjectSetupFocus
          studyTypeId={state.studyType}
          therapeuticArea={state.therapeuticArea}
          rawIdea={state.rawIdea}
          readyToConfirm={isProjectSetupReady(state)}
          confirming={confirming}
          onStudyTypeSelect={handleStudyTypeSelect}
          onTherapeuticAreaChange={handleTherapeuticAreaChange}
          onRawIdeaChange={handleRawIdeaChange}
          onConfirm={handleStartRefinement}
        />
        {bootstrapError && (
          <p className="mt-4 text-[11px]" style={{ color: 'var(--tnx-warn-text)' }}>
            {bootstrapError}
          </p>
        )}
      </ToolShell>
    );
  }

  if (!sessionId) {
    return (
      <ToolShell title="PICO Builder" phase={1}>
        <div className="flex items-center gap-2 py-8 text-[11px]" style={{ color: 'var(--tnx-text-secondary)' }}>
          <Loader2 size={14} className="animate-spin" />
          Restoring session…
        </div>
      </ToolShell>
    );
  }

  return (
    <ToolShell title="PICO Builder" phase={1}>
      <RefinementTreeWorkspace
        sessionId={sessionId}
        rawIdea={state.rawIdea}
        studyType={state.studyType}
        therapeuticArea={state.therapeuticArea}
      />
    </ToolShell>
  );
}
