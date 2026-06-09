import { Loader2, Lock, RefreshCw, Search, Sparkles } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { STUDY_TYPES } from '../../../data/studyTypes.js';
import { useProposal } from '../../../context/ProposalContext.jsx';
import { ToolShell } from '../../shared/ToolShell.jsx';
import { SectionTile } from '../../shared/SectionTile.jsx';
import { RevealSection } from '../../shared/RevealSection.jsx';
import { GapStatementFields } from '../../shared/GapStatementFields.jsx';
import { ResearchDocumentList } from '../../shared/ResearchDocumentList.jsx';
import { PicoReviewTile } from '../../shared/PicoReviewTile.jsx';
import { StudyDesignFooter } from '../../shared/pivot/StudyDesignFooter.jsx';
import { usePivotPreview } from '../../../hooks/usePivotPreview.js';
import { FocusResearchQuestion } from '../../shared/FocusResearchQuestion.jsx';
import { apiClient } from '../../../utils/api.js';
import { deriveBuilderStage, isRefineStage, showResearchStage } from '../../../utils/builderStage.js';
import { isProjectSetupConfirmed, isProjectSetupReady } from '../../../utils/projectSetup.js';
import { ProjectSetupFocus } from './ProjectSetupFocus.jsx';
import { gapFromApiResult } from '../../../utils/gapStatement.js';
import { getStudyType } from '../../../data/studyTypes.js';
import { formatTherapeuticAreaLabel } from '../../../data/therapeuticAreas.js';
import { variantToSuggestion, picoToValues, valuesToPico } from '../../../utils/pivotAdapters.js';
import {
  appendVersionLogEntry,
  createVersionEntry,
  loadVersionLog,
  saveVersionLog,
  versionLogKey
} from '../../../utils/pivotVersionLog.js';
import {
  getPicoValidationWarnings,
  isOptionalEmptyPicoField
} from '../../../utils/picoRequirements.js';
import { hasCompoundQuestion } from '../../../utils/gates.js';
import { applyPivotToggle, PICO_CASCADE, persistPreviewPinsToPivotAxes, splitPivotAxes } from '../../../utils/pivotCascade.js';
import { getActionableReviewSuggestions } from '../../../utils/picoReview.js';
import {
  shouldForceNoveltyResearch,
  shouldReSynthesizeOnly,
  getChangedPicoFields
} from '../../../utils/noveltyInvalidation.js';

const SYNTHESIS_DEBOUNCE_MS = 800;

const PIVOT_COMPONENTS = [
  { key: 'population', label: 'Population', badge: 'P' },
  { key: 'exposure', label: 'Intervention / Exposure', badge: 'I' },
  { key: 'comparator', label: 'Comparator', badge: 'C' },
  { key: 'outcome', label: 'Outcome', badge: 'O' }
];

const DESCRIPTOR_PICO_ORDER = ['population', 'comparator', 'exposure', 'outcome'];
const FLAG_LABELS = { high: '🔴 High overlap', adjacent: '🟡 Adjacent', novel: '🟢 Novel space' };

const picoComponentByKey = Object.fromEntries(PIVOT_COMPONENTS.map((item) => [item.key, item]));

function collectPicoWarnings({ rawIdea, pico, studyTypeId, extraWarnings = [] }) {
  const next = [...extraWarnings];
  if (hasCompoundQuestion(rawIdea)) {
    next.push('Compound question detected — consider narrowing to a single aim.');
  }
  next.push(...getPicoValidationWarnings(pico, studyTypeId));
  return [...new Set(next)];
}

function PanelHeader({ title, subtitle, refreshRecommended = false }) {
  return (
    <div className="mb-3 shrink-0">
      <div className="flex items-center gap-2">
        <h3 className="text-[12px] font-medium">{title}</h3>
        {refreshRecommended && (
          <span
            className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[9px] font-medium uppercase tracking-wide"
            style={{ background: 'var(--tnx-warn-bg)', color: 'var(--tnx-warn-text)' }}
          >
            <RefreshCw size={10} />
            Refresh recommended
          </span>
        )}
      </div>
      {subtitle && (
        <p className="mt-1 text-[11px] leading-relaxed" style={{ color: 'var(--tnx-text-secondary)' }}>
          {subtitle}
        </p>
      )}
    </div>
  );
}

function StudyTypeChangeModal({ onConfirm, onCancel }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ background: 'rgba(0,0,0,0.4)' }}>
      <div className="w-full max-w-md rounded border p-4 shadow-lg" style={{ borderColor: 'var(--tnx-border)', background: 'var(--tnx-surface)' }}>
        <h4 className="text-[13px] font-medium">Change study type?</h4>
        <p className="mt-2 text-[11px]" style={{ color: 'var(--tnx-text-secondary)' }}>
          Changing study type will re-evaluate coherency criteria and reset design readiness. Phase 2 field data will be kept but may need revision.
        </p>
        <div className="mt-4 flex justify-end gap-2">
          <button type="button" onClick={onCancel} className="rounded px-3 py-1.5 text-[11px]" style={{ background: 'var(--tnx-neutral-bg)' }}>Cancel</button>
          <button type="button" onClick={onConfirm} className="rounded px-3 py-1.5 text-[11px] font-medium" style={{ background: 'var(--tnx-blue)', color: 'var(--tnx-blue-text)' }}>Confirm</button>
        </div>
      </div>
    </div>
  );
}

function StudyTypeCell({ studyTypeId, locked = false }) {
  const studyType = getStudyType(studyTypeId);
  return (
    <div className={`rounded border px-2.5 py-2 ${locked ? 'tnx-locked-context-summary__cell' : ''}`}
      style={locked ? undefined : { borderColor: 'var(--tnx-border)', background: 'var(--tnx-neutral-bg)' }}
    >
      <p
        className="text-[9px] font-medium uppercase tracking-wide"
        style={locked ? undefined : { color: 'var(--tnx-text-muted)' }}
      >
        Study type
      </p>
      <p
        className="mt-0.5 text-[11px] font-medium"
        style={locked ? undefined : { color: 'var(--tnx-text-primary)' }}
      >
        {studyType?.name || 'Not selected'}
      </p>
      {studyType && (
        <p className="mt-0.5 text-[10px]" style={locked ? undefined : { color: 'var(--tnx-text-muted)' }}>
          {studyType.trinetxFunction} · PSM {studyType.psmRequired ? 'required' : 'optional'}
        </p>
      )}
    </div>
  );
}

function TherapeuticAreaCell({ therapeuticArea, locked = false }) {
  const areaLabel = formatTherapeuticAreaLabel(therapeuticArea?.primary, therapeuticArea?.secondary);
  return (
    <div className={`rounded border px-2.5 py-2 ${locked ? 'tnx-locked-context-summary__cell' : ''}`}
      style={locked ? undefined : { borderColor: 'var(--tnx-border)', background: 'var(--tnx-neutral-bg)' }}
    >
      <p
        className="text-[9px] font-medium uppercase tracking-wide"
        style={locked ? undefined : { color: 'var(--tnx-text-muted)' }}
      >
        Therapeutic area
      </p>
      <p
        className="mt-0.5 text-[11px] font-medium"
        style={locked ? undefined : { color: 'var(--tnx-text-primary)' }}
      >
        {areaLabel || 'Not selected'}
      </p>
    </div>
  );
}

function ProjectContextSummary({ studyTypeId, therapeuticArea }) {
  return (
    <section className="tnx-locked-context-summary rounded-lg p-4">
      <div className="mb-3 flex items-center gap-1.5 text-[10px] font-medium uppercase tracking-wide">
        <Lock size={11} className="opacity-80" aria-hidden="true" />
        <span className="opacity-80">Locked project setup</span>
      </div>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <StudyTypeCell studyTypeId={studyTypeId} locked />
        <TherapeuticAreaCell therapeuticArea={therapeuticArea} locked />
      </div>
    </section>
  );
}

function StudyComponentsRefine({
  displayPico,
  baselinePico,
  rawIdea,
  projectSummary,
  summaryRefreshing,
  focusQuestionRef,
  pivotAxes,
  studyType,
  picoReview,
  hasSearchResults,
  pivotNeedsRefresh,
  pivotPreviewActive,
  pivotChangedKeys,
  noveltyVerdict,
  onTogglePivot,
  onSave
}) {
  return (
    <div className="w-full">
      <FocusResearchQuestion
        displayPico={displayPico}
        rawIdea={rawIdea}
        summary={projectSummary}
        summaryLoading={summaryRefreshing}
        scrollRef={focusQuestionRef}
      />
      <div
        className={`mb-3 grid grid-cols-1 gap-2 sm:grid-cols-2 ${pivotNeedsRefresh && !pivotPreviewActive ? 'opacity-80' : ''}`}
      >
        {DESCRIPTOR_PICO_ORDER.map((key) => {
          const { label, badge } = picoComponentByKey[key];
          const isPivot = pivotAxes[key]?.pinned === true;
          const softPinned = !pivotPreviewActive && pivotAxes[key]?.softPinned === true;
          const optionalEmpty = isOptionalEmptyPicoField(key, displayPico, studyType);
          const changed = pivotPreviewActive && pivotChangedKeys.includes(key);
          return (
            <PicoReviewTile
              key={`${pivotPreviewActive ? 'preview' : 'current'}-${key}`}
              fieldKey={key}
              label={label}
              badge={badge}
              value={displayPico[key]}
              review={hasSearchResults && !pivotPreviewActive ? picoReview : null}
              studyTypeId={studyType}
              isPivot={isPivot}
              softPinned={softPinned}
              optionalEmpty={optionalEmpty}
              previewMode={pivotPreviewActive}
              fieldChanged={changed}
              baselineValue={baselinePico?.[key]}
              onTogglePivot={() => onTogglePivot(key)}
              onSave={onSave}
            />
          );
        })}
      </div>
      {noveltyVerdict === 'fail' && !pivotPreviewActive && (
        <p className="mt-3 rounded px-2 py-1.5 text-[11px]" style={{ background: 'var(--tnx-warn-bg)', color: 'var(--tnx-warn-text)' }}>
          High overlap detected — use Pivot to explore alternative directions.
        </p>
      )}
    </div>
  );
}

export function PicoBuilderWorkspace() {
  const { state, updateField, updatePico, updateGap, updateTherapeuticArea, setStudyType, setProjectIntel, setActiveTool } = useProposal();

  const builderStage = deriveBuilderStage(state);
  const setBuilderStage = (stage) => updateField('builderStage', stage);

  const [extractingAll, setExtractingAll] = useState(false);
  const [error, setError] = useState('');
  const [pendingStudyType, setPendingStudyType] = useState(null);
  const [researchLoading, setResearchLoading] = useState(false);
  const [synthesisLoading, setSynthesisLoading] = useState(false);
  const [pivotNeedsRefresh, setPivotNeedsRefresh] = useState(false);
  const [researchNeedsRefresh, setResearchNeedsRefresh] = useState(false);
  const [synthesisNeedsRefresh, setSynthesisNeedsRefresh] = useState(false);
  const [preSynthesisDocuments, setPreSynthesisDocuments] = useState([]);
  const [researchRetrievalMeta, setResearchRetrievalMeta] = useState(null);
  const [committingPivot, setCommittingPivot] = useState(false);
  const [versionLog, setVersionLog] = useState([]);
  const studyDesignRef = useRef(null);
  const pivotButtonRef = useRef(null);

  const noveltyCheck = state.projectIntel?.checks?.novelty;
  const priorWork = noveltyCheck?.priorWork || [];
  const currentNoveltyScore = noveltyCheck?.noveltyScore ?? null;
  const saturatedAxes = noveltyCheck?.saturatedAxes || [];
  const noveltyVerdict = noveltyCheck?.status === 'fail' ? 'fail' : 'pass';
  const versionLogStorageKey = versionLogKey({
    studyType: state.studyType,
    therapeuticArea: state.therapeuticArea,
    rawIdea: state.rawIdea
  });

  const noveltyFlag =
    noveltyCheck?.status === 'fail' ? 'high' : noveltyCheck?.status === 'warn' ? 'adjacent' : noveltyCheck ? 'novel' : null;
  const axisKeys = PICO_CASCADE;
  const hasSearchResults = priorWork.length > 0;
  const hasPreSynthesisDocs = preSynthesisDocuments.length > 0;
  const displayDocuments = hasSearchResults ? priorWork : preSynthesisDocuments;
  const retrievalMeta = noveltyCheck?.retrieval || researchRetrievalMeta;
  const hasRunPriorWorkSearch = Boolean(noveltyCheck);
  const projectSummary = state.projectIntel?.summary || null;
  const summaryRefreshing = Boolean(state.projectIntel?.checksRunning?.fast);
  const setupReady = isProjectSetupReady(state);
  const setupConfirmed = isProjectSetupConfirmed(state);
  const showRefine = isRefineStage(builderStage);
  const showResearch = showResearchStage(builderStage);

  const focusQuestionRef = useRef(null);
  const prevSetupConfirmedRef = useRef(setupConfirmed);
  const autoExtractRef = useRef(false);
  const synthesizeTimerRef = useRef(null);
  const researchCorpus = state.projectIntel?.researchCorpus;

  const applyWarnings = (pico, extraWarnings = [], studyTypeId = state.studyType) => {
    updateField('picoWarnings', collectPicoWarnings({ rawIdea: state.rawIdea, pico, studyTypeId, extraWarnings }));
  };

  const handleStudyTypeSelect = (typeId) => {
    if (state.projectSetupConfirmed) return;
    if (state.activePhase >= 2 && state.studyType && typeId !== state.studyType) {
      setPendingStudyType(typeId);
      return;
    }
    setStudyType(typeId);
    applyWarnings(state.pico, [], typeId);
  };

  const handleTherapeuticAreaChange = (payload) => {
    if (state.projectSetupConfirmed) return;
    updateTherapeuticArea(payload);
  };

  const confirmStudyTypeChange = () => {
    if (pendingStudyType) {
      setStudyType(pendingStudyType, { resetIntel: true });
      applyWarnings(state.pico, [], pendingStudyType);
      setPendingStudyType(null);
    }
  };

  const extractAll = async () => {
    const idea = state.rawIdea.trim();
    if (!idea) {
      setError('Enter your research idea first.');
      return;
    }
    setExtractingAll(true);
    setError('');
    updateField('picoWarnings', []);
    updatePico({ population: '', exposure: '', comparator: '', outcome: '' });
    try {
      const result = await apiClient.extractPico({
        rawIdea: idea,
        studyType: state.studyType,
        therapeuticArea: state.therapeuticArea,
        regenerate: true
      });
      const nextPico = {
        population: result.population || '',
        exposure: result.exposure || '',
        comparator: result.comparator || '',
        outcome: result.outcome || ''
      };
      updatePico(nextPico);
      const lockStudyContext = state.projectSetupConfirmed;
      let nextStudyType = state.studyType;
      if (!lockStudyContext && result.therapeuticArea) {
        updateTherapeuticArea({
          primary: result.therapeuticArea.primary || '',
          secondary: result.therapeuticArea.secondary || ''
        });
      }
      if (!lockStudyContext && result.suggestedStudyType) {
        const type = STUDY_TYPES.find((t) => t.id === result.suggestedStudyType);
        if (type) {
          setStudyType(type.id);
          nextStudyType = type.id;
        }
      }
      applyWarnings(nextPico, result.warnings || [], nextStudyType);
      const existingLog = loadVersionLog(versionLogStorageKey);
      if (!existingLog.length) {
        const initialEntry = createVersionEntry({
          pico: picoToValues(nextPico),
          noveltyScore: null,
          tag: 'initial'
        });
        persistVersionLog([initialEntry]);
      }
      setBuilderStage('research');
    } catch (err) {
      setError(err.message || 'Extraction failed');
    } finally {
      setExtractingAll(false);
    }
  };

  const handleConfirmProjectSetup = () => {
    if (!setupReady || state.projectSetupConfirmed) return;
    updateField('projectSetupConfirmed', true);
    updateField('rightPanelOpen', true);
  };

  useEffect(() => {
    if (!state.projectSetupConfirmed) {
      autoExtractRef.current = false;
      return;
    }
    if (autoExtractRef.current || builderStage !== 'idea') return;
    autoExtractRef.current = true;
    extractAll();
  }, [state.projectSetupConfirmed, builderStage]);

  useEffect(() => {
    if (!prevSetupConfirmedRef.current && setupConfirmed) {
      focusQuestionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
    prevSetupConfirmedRef.current = setupConfirmed;
  }, [setupConfirmed]);

  useEffect(() => {
    setVersionLog(loadVersionLog(versionLogStorageKey));
  }, [versionLogStorageKey]);

  const persistVersionLog = (entries) => {
    setVersionLog(entries);
    saveVersionLog(versionLogStorageKey, entries);
  };

  const appendLog = (entry) => {
    setVersionLog((prev) => {
      const next = appendVersionLogEntry(prev, entry);
      saveVersionLog(versionLogStorageKey, next);
      return next;
    });
  };

  const applySearchResult = (result, check) => {
    setProjectIntel({ checks: { novelty: check } });
    const gap = gapFromApiResult(result);
    if (gap) updateGap(gap);
  };

  const buildResearchCorpus = (research) => ({
    researchRunId: research.researchRunId,
    pmids: (research.retrievedPapers || []).map((p) => p.pmid).filter(Boolean),
    retrievedAt: research.retrieval?.retrievedAt || new Date().toISOString(),
    queriesUsed: research.retrieval?.queriesUsed || []
  });

  const performNoveltySynthesize = async ({
    pico = state.pico,
    corpus = researchCorpus,
    confidence = 'live'
  } = {}) => {
    if (!corpus?.pmids?.length) {
      throw new Error('No research corpus available. Run Research first.');
    }

    const result = await apiClient.panelNoveltySynthesize({
      pico,
      studyType: state.studyType,
      therapeuticArea: state.therapeuticArea,
      rawIdea: state.rawIdea,
      pmids: corpus.pmids,
      researchRunId: corpus.researchRunId,
      confidence
    });
    applySearchResult(result.raw || result, result.check);
    return result;
  };

  const runNoveltyResearch = async () => {
    setResearchLoading(true);
    setError('');
    try {
      const research = await apiClient.noveltyResearch({
        pico: state.pico,
        studyType: state.studyType,
        therapeuticArea: state.therapeuticArea,
        rawIdea: state.rawIdea,
        existingPriorWork: priorWork
      });

      if (research.llmFallback) {
        const fallback = await apiClient.panelNovelty({
          pico: state.pico,
          studyType: state.studyType,
          therapeuticArea: state.therapeuticArea,
          rawIdea: state.rawIdea,
          existingPriorWork: priorWork,
          confidence: 'live'
        });
        applySearchResult(fallback.raw || fallback, fallback.check);
        setProjectIntel({ researchCorpus: null });
        setPreSynthesisDocuments([]);
        setResearchRetrievalMeta(fallback.raw?.retrieval || fallback.check?.retrieval || null);
        setResearchNeedsRefresh(false);
        setSynthesisNeedsRefresh(false);
        setPivotNeedsRefresh(true);
        const gap = gapFromApiResult(fallback.raw || fallback) || state.gap;
        await runPicoReviewWithData({
          pico: state.pico,
          gap,
          priorWork: fallback.check?.priorWork || []
        });
        return { llmFallback: true };
      }

      const corpus = buildResearchCorpus(research);
      setProjectIntel({ researchCorpus: corpus });
      setPreSynthesisDocuments(research.filteredPapers || research.retrievedPapers || []);
      setResearchRetrievalMeta(research.retrieval);
      setResearchNeedsRefresh(false);
      setSynthesisNeedsRefresh(true);
      return { corpus, llmFallback: false };
    } catch (err) {
      const message = err.response?.data?.error || err.message || 'Literature research failed';
      setError(message);
      throw err;
    } finally {
      setResearchLoading(false);
    }
  };

  const runNoveltySynthesize = async ({
    pico = state.pico,
    corpus = researchCorpus,
    runReview = true
  } = {}) => {
    setSynthesisLoading(true);
    setError('');
    try {
      const result = await performNoveltySynthesize({ pico, corpus, confidence: 'live' });
      setSynthesisNeedsRefresh(false);
      setResearchNeedsRefresh(false);
      setPivotNeedsRefresh(true);
      if (runReview) {
        const gap = gapFromApiResult(result.raw || result) || state.gap;
        await runPicoReviewWithData({
          pico,
          gap,
          priorWork: result.check?.priorWork || []
        });
      }
      return result;
    } catch (err) {
      const message = err.response?.data?.error || err.message || 'Literature synthesis failed';
      setError(message);
      throw err;
    } finally {
      setSynthesisLoading(false);
    }
  };

  const runNoveltyCheck = async () => {
    setError('');
    try {
      const researchResult = await runNoveltyResearch();
      if (researchResult?.llmFallback || !researchResult?.corpus?.pmids?.length) {
        return;
      }
      await runNoveltySynthesize({ corpus: researchResult.corpus });
    } catch {
      /* errors surfaced via setError in sub-handlers */
    }
  };

  const runPicoReviewWithData = async ({ pico, gap, priorWork: reviewPriorWork }) => {
    try {
      const review = await apiClient.reviewPico({
        pico,
        gap,
        studyType: state.studyType,
        rawIdea: state.rawIdea,
        priorWork: reviewPriorWork
      });
      updateField('picoReview', review);
      updateField('picoReviewStale', false);
    } catch (err) {
      setError(err.message || 'PICO review failed');
    }
  };

  const scheduleReSynthesize = (nextPico, corpus = researchCorpus) => {
    clearTimeout(synthesizeTimerRef.current);
    setSynthesisNeedsRefresh(true);
    synthesizeTimerRef.current = setTimeout(async () => {
      if (!corpus?.pmids?.length) return;
      try {
        await runNoveltySynthesize({ pico: nextPico, corpus });
      } catch {
        /* error surfaced in runNoveltySynthesize */
      }
    }, SYNTHESIS_DEBOUNCE_MS);
  };

  const buildPivotPayload = (textDirection, previewAxes) => {
    const axesForPivot = previewAxes ?? state.pivotAxes;
    const { pinnedAxes, softPinnedAxes, pivotAxes: openPivotAxes } = splitPivotAxes(axesForPivot, axisKeys);
    const softPinnedValues = softPinnedAxes.reduce((acc, key) => {
      acc[key] = state.pico[key] || '';
      return acc;
    }, {});
    return {
      pico: {
        population: state.pico.population,
        exposure: state.pico.exposure,
        comparator: state.pico.comparator,
        outcome: state.pico.outcome
      },
      pinnedAxes,
      softPinnedAxes,
      softPinnedValues,
      pivotAxes: openPivotAxes,
      priorWork,
      studyType: state.studyType,
      gap: state.gap,
      therapeuticArea: state.therapeuticArea,
      textDirection: String(textDirection || '').trim() || undefined,
      noveltyScoreCurrent: currentNoveltyScore,
      noveltyFailureAxes: saturatedAxes,
      picoVersionLog: versionLog
    };
  };

  const handlePivotGenerate = async (textDirection, { previewPivotAxes: previewAxes } = {}) => {
    if (!hasRunPriorWorkSearch) {
      return { conflictMessage: 'Run Research and Synthesize before generating pivot variants.' };
    }
    setError('');
    try {
      const result = await apiClient.generatePivot(buildPivotPayload(textDirection, previewAxes));
      if (result.conflictMessage) {
        return { conflictMessage: result.conflictMessage };
      }
      const variants = result.variants || [];
      if (!variants.length) {
        return { conflictMessage: 'No pivot suggestion returned. Unpin an axis or add direction.' };
      }
      const variant = variants[0];
      const suggestion = variantToSuggestion(variant, state.pico, state.pico);
      setPivotNeedsRefresh(false);
      return { suggestion };
    } catch (err) {
      setError(err.message || 'Pivot generation failed');
      return { conflictMessage: err.message || 'Pivot generation failed' };
    }
  };

  const commitPivotVariant = async (
    suggestion,
    { previewPivotAxes: previewAxes, previewBaselinePico: previewBaseline, tag = 'manual_pivot' } = {}
  ) => {
    const spec = suggestion.spec || valuesToPico(suggestion);

    setCommittingPivot(true);
    setError('');
    try {
      appendLog(
        createVersionEntry({
          pico: picoToValues(state.pico),
          noveltyScore: currentNoveltyScore,
          tag: noveltyVerdict === 'fail' ? 'novelty_failure' : tag,
          saturatedAxes
        })
      );

      updatePico({
        population: spec.population ?? state.pico.population,
        exposure: spec.exposure ?? state.pico.exposure,
        comparator: spec.comparator ?? state.pico.comparator,
        outcome: spec.outcome ?? state.pico.outcome
      });

      if (previewAxes && previewBaseline) {
        const nextPivotAxes = persistPreviewPinsToPivotAxes({
          previewPivotAxes: previewAxes,
          previewBaselinePico: previewBaseline,
          committedPico: spec,
          axisKeys
        });
        if (nextPivotAxes) {
          updateField('pivotAxes', nextPivotAxes);
        }
      }

      updateField('pivotCandidates', []);
      updateField('pivotBaselinePico', null);
      setPivotNeedsRefresh(true);

      await runNoveltyCheck();

      appendLog(
        createVersionEntry({
          pico: picoToValues(spec),
          noveltyScore: null,
          tag
        })
      );
    } catch (err) {
      setError(err.message || 'Pivot commit failed');
      throw err;
    } finally {
      setCommittingPivot(false);
    }
  };

  const handlePivotCommit = async (suggestion, previewContext) => {
    await commitPivotVariant(suggestion, previewContext);
  };

  const handlePicoFieldSave = async (field, value) => {
    const prevPico = state.pico;
    const nextPico = { ...state.pico, [field]: value };
    updatePico({ [field]: value });

    const forceResearch = shouldForceNoveltyResearch({
      prevPico,
      nextPico,
      prevArea: state.therapeuticArea,
      nextArea: state.therapeuticArea,
      researchCorpus
    });

    if (forceResearch) {
      setResearchNeedsRefresh(true);
      setSynthesisNeedsRefresh(false);
      setPreSynthesisDocuments([]);
    } else if (
      shouldReSynthesizeOnly({
        prevPico,
        nextPico,
        prevArea: state.therapeuticArea,
        nextArea: state.therapeuticArea,
        researchCorpus
      })
    ) {
      setResearchNeedsRefresh(false);
      scheduleReSynthesize(nextPico);
    } else if (getChangedPicoFields(prevPico, nextPico).length > 0) {
      setResearchNeedsRefresh(true);
    }

    updateField('picoReviewStale', true);
    await runPicoReviewWithData({ pico: nextPico, gap: state.gap, priorWork });
  };

  const pivot = usePivotPreview({
    containerRef: studyDesignRef,
    pivotButtonRef,
    baselinePico: state.pico,
    baselinePivotAxes: state.pivotAxes,
    axisKeys,
    onGenerate: handlePivotGenerate,
    onCommit: handlePivotCommit,
    hasRunPriorWork: hasRunPriorWorkSearch
  });

  const togglePivot = (axis) => {
    if (pivot.previewActive && pivot.previewPivotAxes) {
      pivot.togglePreviewPivotAxis(axis, state.pico[axis] || '');
      setPivotNeedsRefresh(true);
      return;
    }
    const nextPivotAxes = applyPivotToggle(state.pivotAxes, axis, state.pico[axis] || '');
    updateField('pivotAxes', nextPivotAxes);
    setPivotNeedsRefresh(true);
  };

  const studyDesignDisplayPico =
    pivot.previewActive && pivot.proposedPico ? pivot.proposedPico : state.pico;

  const reviewSuggestions =
    hasSearchResults && !pivot.previewActive && state.picoReview
      ? getActionableReviewSuggestions(state.picoReview)
      : [];

  const pivotChrome = (
    <StudyDesignFooter
      suggestions={reviewSuggestions}
      onApplySuggestion={handlePicoFieldSave}
      previewActive={pivot.previewActive}
      uiState={pivot.uiState}
      customInstruction={pivot.customInstruction}
      instructionExpanded={pivot.instructionExpanded}
      instructionRef={pivot.instructionRef}
      committing={pivot.committing || committingPivot}
      hasRunPriorWork={hasRunPriorWorkSearch}
      onOpenPivot={pivot.openPivot}
      onShuffle={pivot.shuffle}
      onUndo={pivot.undo}
      canUndo={pivot.canUndo}
      onCommit={pivot.commit}
      onCancel={pivot.abort}
      onToggleInstruction={pivot.toggleInstruction}
      onInstructionChange={pivot.setCustomInstruction}
      pivotButtonRef={pivotButtonRef}
    />
  );

  const handleContinueToFeasibility = () => {
    setActiveTool('feasibilityChecker');
  };

  if (!setupConfirmed) {
    return (
      <ProjectSetupFocus
        studyTypeId={state.studyType}
        therapeuticArea={state.therapeuticArea}
        rawIdea={state.rawIdea}
        readyToConfirm={setupReady}
        confirming={extractingAll}
        onStudyTypeSelect={handleStudyTypeSelect}
        onTherapeuticAreaChange={handleTherapeuticAreaChange}
        onRawIdeaChange={(value) => {
          updateField('rawIdea', value);
          if (state.picoWarnings?.length) updateField('picoWarnings', []);
        }}
        onConfirm={handleConfirmProjectSetup}
      />
    );
  }

  return (
    <ToolShell
      wide
      bare
      hideContinue={!showResearch}
      title="Project Idea & Refine"
      description="Confirm your project setup, then search prior work and explore pivot variations on your AI-generated study design."
      continueLabel="Continue to Timeframe & Feasibility"
      onContinue={handleContinueToFeasibility}
    >
      <div className="space-y-4">
        <div className="tnx-reveal py-1">
          <ProjectContextSummary
            studyTypeId={state.studyType}
            therapeuticArea={state.therapeuticArea}
          />
        </div>

        {extractingAll && (
          <p className="inline-flex items-center gap-2 text-[11px]" style={{ color: 'var(--tnx-text-secondary)' }}>
            <Loader2 size={14} className="animate-spin" />
            Generating study components with AI…
          </p>
        )}

        {error && (
          <p className="text-[11px]" style={{ color: 'var(--tnx-danger-text)' }}>{error}</p>
        )}

        <RevealSection show={showRefine}>
          <div ref={studyDesignRef} className="tnx-study-design-pivot-root relative">
            <SectionTile
              title="PICO Design"
              className={pivot.previewActive ? 'tnx-study-design--pivot-preview' : ''}
              footer={pivotChrome}
              footerActive={pivot.previewActive}
              showPreviewTab={pivot.previewActive}
            >
              <StudyComponentsRefine
                displayPico={studyDesignDisplayPico}
                baselinePico={pivot.previewBaselinePico ?? state.pico}
                rawIdea={state.rawIdea}
                projectSummary={projectSummary}
                summaryRefreshing={summaryRefreshing}
                focusQuestionRef={focusQuestionRef}
                pivotAxes={
                  pivot.previewActive && pivot.previewPivotAxes ? pivot.previewPivotAxes : state.pivotAxes
                }
                studyType={state.studyType}
                picoReview={state.picoReview}
                hasSearchResults={hasSearchResults}
                pivotNeedsRefresh={pivotNeedsRefresh}
                pivotPreviewActive={pivot.previewActive}
                pivotChangedKeys={pivot.latestChangedKeys}
                noveltyVerdict={noveltyVerdict}
                onTogglePivot={togglePivot}
                onSave={handlePicoFieldSave}
              />
            </SectionTile>
          </div>
        </RevealSection>

        <RevealSection show={showResearch} delayMs={150}>
          <SectionTile title="Research gap & prior work">
            <div className="grid min-h-[24rem] grid-cols-1 gap-6 lg:grid-cols-2 lg:gap-0">
              <div className="flex flex-col pr-0 lg:pr-5">
                <PanelHeader
                  title="Research gap"
                  subtitle="Generated when you synthesize prior work. Hover citation numbers for source excerpts."
                  refreshRecommended={synthesisNeedsRefresh}
                />
                <button
                  type="button"
                  onClick={() => runNoveltySynthesize()}
                  disabled={synthesisLoading || researchLoading || !researchCorpus?.pmids?.length}
                  title={!researchCorpus?.pmids?.length ? 'Run Research first to fetch papers' : undefined}
                  className="mb-3 inline-flex w-full items-center justify-center gap-2 rounded px-3 py-2.5 text-[12px] font-medium sm:w-auto disabled:cursor-not-allowed disabled:opacity-50"
                  style={{
                    background: synthesisNeedsRefresh ? 'var(--tnx-warn-bg)' : 'var(--tnx-blue)',
                    color: synthesisNeedsRefresh ? 'var(--tnx-warn-text)' : 'var(--tnx-blue-text)',
                    border: synthesisNeedsRefresh ? '1px solid var(--tnx-warn-border)' : 'none'
                  }}
                >
                  {synthesisLoading ? <Loader2 size={14} className="animate-spin" /> : <Sparkles size={14} />}
                  Synthesize
                </button>
                <div className={synthesisNeedsRefresh ? 'opacity-80' : ''}>
                  <GapStatementFields compact gap={state.gap} priorWork={priorWork} />
                </div>
                {noveltyFlag && !synthesisNeedsRefresh && (
                  <p className="mt-3 rounded px-3 py-2 text-[12px] font-medium" style={{ background: 'var(--tnx-neutral-bg)' }}>
                    {FLAG_LABELS[noveltyFlag] || noveltyFlag}
                  </p>
                )}
              </div>
              <div className="flex flex-col pl-0 lg:border-l lg:pl-5" style={{ borderColor: 'var(--tnx-border-light)' }}>
                <PanelHeader
                  title="Prior work"
                  subtitle="Fetched from PubMed when you run Research."
                  refreshRecommended={researchNeedsRefresh}
                />
                <button
                  type="button"
                  onClick={runNoveltyResearch}
                  disabled={researchLoading || synthesisLoading}
                  className="mb-3 inline-flex w-full items-center justify-center gap-2 rounded px-3 py-2.5 text-[12px] font-medium sm:w-auto"
                  style={{
                    background: researchNeedsRefresh ? 'var(--tnx-warn-bg)' : 'var(--tnx-blue)',
                    color: researchNeedsRefresh ? 'var(--tnx-warn-text)' : 'var(--tnx-blue-text)',
                    border: researchNeedsRefresh ? '1px solid var(--tnx-warn-border)' : 'none'
                  }}
                >
                  {researchLoading ? <Loader2 size={14} className="animate-spin" /> : <Search size={14} />}
                  Research
                </button>
                <div className={`min-h-0 flex-1 overflow-y-auto pr-1 ${researchNeedsRefresh ? 'opacity-80' : ''}`}>
                  {retrievalMeta?.status === 'real' && (hasSearchResults || hasPreSynthesisDocs) && (
                    <p className="mb-2 text-[10px]" style={{ color: 'var(--tnx-text-muted)' }}>
                      Retrieved {retrievalMeta.papersRetrieved ?? '—'} papers from PubMed
                      {retrievalMeta.papersAfterFilter != null
                        ? ` · Filtered to ${retrievalMeta.papersAfterFilter} relevant`
                        : ''}
                      {hasSearchResults && retrievalMeta.papersReturned != null
                        ? ` · AI ranked top ${retrievalMeta.papersReturned}`
                        : ''}
                    </p>
                  )}
                  {retrievalMeta?.status === 'llm_fallback' && (
                    <p className="mb-2 rounded px-2 py-1.5 text-[10px]" style={{ background: 'var(--tnx-warn-bg)', color: 'var(--tnx-warn-text)' }}>
                      Live retrieval unavailable — citations are AI-generated estimates
                    </p>
                  )}
                  {hasPreSynthesisDocs && !hasSearchResults && (
                    <p className="mb-2 text-[10px]" style={{ color: 'var(--tnx-text-muted)' }}>
                      Retrieved papers (unranked — run Synthesize to rank)
                    </p>
                  )}
                  {!hasSearchResults && !hasPreSynthesisDocs && !researchLoading && (
                    <p className="rounded border border-dashed px-4 py-8 text-center text-[11px]" style={{ borderColor: 'var(--tnx-border)', color: 'var(--tnx-text-muted)' }}>
                      Run Research to fetch PubMed papers for your PICO.
                    </p>
                  )}
                  {researchLoading && (
                    <p className="rounded border border-dashed px-4 py-8 text-center text-[11px]" style={{ borderColor: 'var(--tnx-border)', color: 'var(--tnx-text-muted)' }}>
                      Searching PubMed for relevant studies…
                    </p>
                  )}
                  <ResearchDocumentList documents={displayDocuments} gap={state.gap} />
                </div>
              </div>
            </div>
          </SectionTile>
        </RevealSection>
      </div>

      {pendingStudyType && (
        <StudyTypeChangeModal onConfirm={confirmStudyTypeChange} onCancel={() => setPendingStudyType(null)} />
      )}
    </ToolShell>
  );
}
