import { useState, useEffect } from 'react';
import SectionHeader from '../components/shared/SectionHeader.jsx';
import FloatingTile from '../components/shared/FloatingTile.jsx';
import StatusActionBar from '../components/shared/StatusActionBar.jsx';
import StatusBadge from '../components/shared/StatusBadge.jsx';
import AgentStatus from '../components/shared/AgentStatus.jsx';
import IdeaInput from '../components/idea/IdeaInput.jsx';
import StudyTypeSelector from '../components/idea/StudyTypeSelector.jsx';
import TherapeuticAreaSelector from '../components/idea/TherapeuticAreaSelector.jsx';
import PicoFields from '../components/idea/PicoFields.jsx';
import NoveltyResult from '../components/idea/NoveltyResult.jsx';
import KeywordPanel from '../components/idea/KeywordPanel.jsx';
import { useApp, useAutopilotCallbacksRef } from '../context/AppContext.jsx';
import { useAutopilot } from '../hooks/useAutopilot.js';
import {
  extractIdea,
  extractKeywords,
  researchNoveltyStream,
  synthesizeNoveltyStream
} from '../utils/api.js';

function formatGapStatement(gap) {
  if (typeof gap === 'string') return gap;
  if (!gap) return '';
  const parts = [];
  for (const section of ['clinicalImportance', 'priorKnowledge', 'remainingGap']) {
    const bullets = gap[section] || [];
    for (const b of bullets) {
      parts.push(typeof b === 'string' ? b : b.text || '');
    }
  }
  return parts.filter(Boolean).join(' ');
}

export default function IdeaScreen() {
  const { state, dispatch } = useApp();
  const autopilot = useAutopilot();
  const autopilotCallbacksRef = useAutopilotCallbacksRef();
  const [extracting, setExtracting] = useState(false);
  const [validating, setValidating] = useState(false);
  const [agentMessage, setAgentMessage] = useState('');
  const [noveltyActivity, setNoveltyActivity] = useState([]);
  const [picoExtracted, setPicoExtracted] = useState(false);
  const [areasSuggested, setAreasSuggested] = useState(false);

  async function runKeywordExtraction(pico, therapeuticArea) {
    dispatch({ type: 'SET_KEYWORD_STATUS', payload: { status: 'extracting' } });
    try {
      const result = await extractKeywords({
        pico: {
          population: pico.population,
          intervention: pico.intervention,
          comparator: pico.comparator,
          outcome: pico.outcome
        },
        therapeuticArea
      });
      dispatch({
        type: 'SET_KEYWORDS',
        payload: {
          clinical: result.keywords?.clinical || [],
          methodological: result.keywords?.methodological || [],
          mechanistic: result.keywords?.mechanistic || [],
          userGenerated: [],
          source: 'extracted'
        }
      });
    } catch (error) {
      console.error(error);
      dispatch({
        type: 'SET_KEYWORD_STATUS',
        payload: {
          status: 'error',
          error: 'Keyword extraction failed. You can still validate PICO.'
        }
      });
    }
  }

  async function handleExtract() {
    if (!state.ideaInput.trim()) return;
    setExtracting(true);
    setAgentMessage('Extracting PICO…');
    try {
      const result = await extractIdea(state.ideaInput);
      const { therapeuticArea, ...pico } = result;
      dispatch({ type: 'SET_PICO', payload: pico });
      let area = state.therapeuticArea;
      if (therapeuticArea?.primary) {
        const keepManual = Boolean(state.therapeuticArea.primary?.trim());
        if (!keepManual) {
          dispatch({ type: 'SET_THERAPEUTIC_AREA', payload: therapeuticArea });
          area = therapeuticArea;
          setAreasSuggested(true);
        }
      }
      setPicoExtracted(true);
      await runKeywordExtraction(pico, area);
    } catch (error) {
      console.error(error);
    } finally {
      setExtracting(false);
      setAgentMessage('');
    }
  }

  function handleSaveKeywords(updated) {
    dispatch({ type: 'SET_KEYWORDS', payload: updated });
  }

  // picoOverride / therapeuticAreaOverride allow autopilot to pass fresh state
  // values read from stateRef at call time, bypassing the stale closure problem.
  async function handleValidate(picoOverride, therapeuticAreaOverride) {
    const pico = picoOverride || state.pico;
    const therapeuticArea = therapeuticAreaOverride || state.therapeuticArea;
    if (!pico.population?.trim() || !therapeuticArea.primary?.trim()) return;
    setValidating(true);
    setNoveltyActivity([]);
    dispatch({ type: 'SET_NOVELTY', payload: { status: 'loading' } });
    setAgentMessage('Searching PubMed…');

    const appendActivity = (entry) => {
      setNoveltyActivity((prev) => [...prev, entry]);
      if (entry.message) {
        setAgentMessage(entry.message);
      }
    };

    try {
      const research = await researchNoveltyStream(
        {
          pico: {
            population: pico.population,
            exposure: pico.intervention,
            comparator: pico.comparator,
            outcome: pico.outcome
          },
          keywords: state.keywords,
          studyType: 'tte',
          therapeuticArea,
          rawIdea: state.ideaInput
        },
        appendActivity
      );

      // Show soft saturation warning before the LLM synthesis completes (P2 fast-path UX)
      const preLLMSaturationFlag =
        research.retrieval?.retrievalStats?.preLLMSaturationFlag ?? false;
      if (preLLMSaturationFlag) {
        dispatch({
          type: 'SET_NOVELTY',
          payload: { status: 'loading', preLLMSaturationFlag: true }
        });
      }

      setAgentMessage('Synthesizing gap…');
      const synth = await synthesizeNoveltyStream(
        {
          researchRunId: research.researchRunId,
          filteredPapers: research.filteredPapers,
          pmids: (research.filteredPapers || []).map((p) => p.pmid).filter(Boolean),
          pico: {
            population: pico.population,
            exposure: pico.intervention,
            comparator: pico.comparator,
            outcome: pico.outcome
          },
          keywords: state.keywords,
          studyType: 'tte',
          therapeuticArea,
          rawIdea: state.ideaInput,
          domainNarrative: state.domainNarrative || null,
          retrievalMeta: research.retrieval || {}
        },
        appendActivity
      );

      const gapStatement = synth.gapStatement || formatGapStatement(synth.gap) || '';
      const priorWork = synth.priorWork || [];
      const pmids = priorWork
        .map((p) => (typeof p === 'string' ? p : p.pmid))
        .filter(Boolean);
      const noveltyFlag = synth.noveltyFlag || synth.noveltyScore || 'medium';
      const scoreMap = { high: 'low', adjacent: 'medium', novel: 'high' };
      const saturationFlag =
        typeof synth.saturationFlag === 'boolean'
          ? synth.saturationFlag
          : noveltyFlag === 'high';

      dispatch({
        type: 'SET_NOVELTY',
        payload: {
          gapStatement,
          whatIsKnown: synth.whatIsKnown || '',
          whatIsMissing: synth.whatIsMissing || '',
          supportingPmids: pmids,
          filteredPapers: research.filteredPapers || [],
          saturationFlag,
          noveltyScore: scoreMap[noveltyFlag] || noveltyFlag,
          keywordAnalysis: synth.keywordAnalysis || null,
          status: 'done'
        }
      });
      // Reset pipeline so StudioScreen runs fresh prepare step
      dispatch({ type: 'SET_PIPELINE', payload: { status: 'idle', corpusId: null, proposedDesignSpec: null, confirmedDesignSpec: null } });
      dispatch({ type: 'SET_PICO_CONFIRMED', payload: true });
    } catch (error) {
      console.error(error);
      dispatch({ type: 'SET_NOVELTY', payload: { status: 'error' } });
    } finally {
      setValidating(false);
      setAgentMessage('');
    }
  }

  function handleStartAutopilot() {
    autopilot.start({
      onExtract: handleExtract,
      onValidate: handleValidate,
      onConfirm: () => {},
      onGrade: () => {}
    });
  }

  // Register idea-phase callbacks into shared ref so AutopilotFab in App.jsx can start autopilot
  useEffect(() => {
    autopilotCallbacksRef.current = {
      ...autopilotCallbacksRef.current,
      onExtract: handleExtract,
      onValidate: handleValidate
    };
  }, [handleExtract, handleValidate, autopilotCallbacksRef]);

  function handleBuildProposal() {
    // #region agent log
    fetch('http://127.0.0.1:7755/ingest/0c5d1790-428f-49b1-985a-586adafd85fb',{method:'POST',headers:{'Content-Type':'application/json','X-Debug-Session-Id':'ebd537'},body:JSON.stringify({sessionId:'ebd537',location:'IdeaScreen.jsx:handleBuildProposal',message:'Build Proposal clicked',data:{scrollY:window.scrollY,docHeight:document.documentElement.scrollHeight,noveltyStatus:state.novelty?.status,proposalStatus:state.proposalStatus},timestamp:Date.now(),hypothesisId:'H1-H4',runId:'post-fix'})}).catch(()=>{});
    // #endregion
    if (state.proposalStatus === 'error' && !state.proposalText) {
      dispatch({ type: 'SET_PROPOSAL_STATUS', payload: 'idle' });
    }
    dispatch({ type: 'SET_SCREEN', payload: 'studio' });
  }

  return (
    <div className="app-page screen-teal screen-section">
      <h2 className="screen-h2">Idea &amp; PICO</h2>
      <FloatingTile variant="teal" className="screen-section">
        <SectionHeader
          icon="ti-bulb"
          title="Research Concept"
          description="Enter your clinical research idea and extract structured PICO elements."
          screenClass="screen-teal"
        />
        <IdeaInput />
      </FloatingTile>

      <FloatingTile variant="teal">
        <StudyTypeSelector />
      </FloatingTile>

      <FloatingTile variant="teal">
        <TherapeuticAreaSelector showAiBadge={areasSuggested} />
      </FloatingTile>

      <FloatingTile variant="teal">
        <StatusActionBar
          leftLabel="Step"
          leftValue="Extract PICO"
          rightLabel="Study Type"
          rightValue="TTE"
        >
          <AgentStatus message={extracting ? agentMessage : ''} />
          <button
            className="btn-primary"
            onClick={handleExtract}
            disabled={extracting || autopilot.active || !state.ideaInput.trim()}
          >
            <i className="ti ti-target" aria-hidden="true" />
            Extract PICO
          </button>
        </StatusActionBar>
      </FloatingTile>

      {picoExtracted && (
        <FloatingTile variant="teal" className="screen-section">
          <PicoFields showAiBadge={picoExtracted} />
        </FloatingTile>
      )}

      {picoExtracted && (
        <FloatingTile variant="teal" className="screen-section">
          <KeywordPanel
            keywords={state.keywords}
            keywordStatus={state.keywordStatus}
            keywordError={state.keywordError}
            pico={state.pico}
            onSave={handleSaveKeywords}
          />
        </FloatingTile>
      )}

      {picoExtracted && (
        <>
          <FloatingTile variant="teal">
            <StatusActionBar
              leftLabel="Validation"
              leftValue="Novelty check"
              rightLabel="Gate"
              rightValue={state.picoConfirmed ? 'Confirmed' : 'Required'}
            >
              {!state.picoConfirmed && (
                <StatusBadge variant="green">Required</StatusBadge>
              )}
              <AgentStatus message={validating ? agentMessage : ''} />
              <button
                className="btn-primary"
                onClick={handleValidate}
                disabled={
                  validating ||
                  state.keywordStatus === 'extracting' ||
                  !state.pico.population?.trim() ||
                  !state.therapeuticArea.primary?.trim()
                }
              >
                <i className="ti ti-search" aria-hidden="true" />
                Validate PICO
              </button>
            </StatusActionBar>
          </FloatingTile>

          <FloatingTile variant="teal">
            <NoveltyResult
              agentMessage={validating ? agentMessage : ''}
              activityLog={validating ? noveltyActivity : []}
            />
          </FloatingTile>
        </>
      )}

      <FloatingTile variant="teal">
        <StatusActionBar
          leftLabel="Next"
          leftValue="Proposal Studio"
          rightLabel="Status"
          rightValue="Open"
        >
          <button className="btn-primary" onClick={handleBuildProposal}>
            Build Proposal
            <i className="ti ti-arrow-right" aria-hidden="true" />
          </button>
        </StatusActionBar>
      </FloatingTile>
    </div>
  );
}
