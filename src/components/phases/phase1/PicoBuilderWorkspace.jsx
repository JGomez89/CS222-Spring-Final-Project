import { ChevronRight, Loader2, RefreshCw, Search, Shuffle, Sparkles } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { STUDY_TYPES } from '../../../data/studyTypes.js';
import { useProposal } from '../../../context/ProposalContext.jsx';
import { ToolShell } from '../../shared/ToolShell.jsx';
import { SectionTile } from '../../shared/SectionTile.jsx';
import { MorphPanel, RevealSection } from '../../shared/RevealSection.jsx';
import { GapStatementFields } from '../../shared/GapStatementFields.jsx';
import { ResearchDocumentList } from '../../shared/ResearchDocumentList.jsx';
import { PicoReviewTile } from '../../shared/PicoReviewTile.jsx';
import { PivotVariantStepper } from '../../shared/PivotVariantStepper.jsx';
import { apiClient } from '../../../utils/api.js';
import { deriveBuilderStage, isRefineStage, showResearchStage } from '../../../utils/builderStage.js';
import { isProjectSetupConfirmed, isProjectSetupReady } from '../../../utils/projectSetup.js';
import { ProjectSetupFocus } from './ProjectSetupFocus.jsx';
import { createEmptyGap, gapFromApiResult } from '../../../utils/gapStatement.js';
import { getStudyType } from '../../../data/studyTypes.js';
import { formatTherapeuticAreaLabel } from '../../../data/therapeuticAreas.js';
import {
  getPicoBlockers,
  getPicoHelperText,
  getPicoRequirements,
  getPicoValidationWarnings,
  getRequirementBadge,
  isOptionalEmptyPicoField,
  isPicoCoreComplete
} from '../../../utils/picoRequirements.js';
import { hasCompoundQuestion } from '../../../utils/gates.js';
import { isGatesBypassed } from '../../../utils/devBypass.js';
import {
  applyPivotToggle,
  buildCascadeWarning,
  PICO_CASCADE,
  splitPivotAxes
} from '../../../utils/pivotCascade.js';

const PICO_FIELDS = [
  ['population', 'Population (P)'],
  ['exposure', 'Intervention / Exposure (I)'],
  ['comparator', 'Comparator (C)'],
  ['outcome', 'Outcome (O)']
];

const PIVOT_COMPONENTS = [
  { key: 'population', label: 'Population', badge: 'P' },
  { key: 'exposure', label: 'Intervention / Exposure', badge: 'I' },
  { key: 'comparator', label: 'Comparator', badge: 'C' },
  { key: 'outcome', label: 'Outcome', badge: 'O' }
];

const DESCRIPTOR_PICO_ORDER = ['population', 'comparator', 'exposure', 'outcome'];
const FLAG_LABELS = { high: '🔴 High overlap', adjacent: '🟡 Adjacent', novel: '🟢 Novel space' };

const picoComponentByKey = Object.fromEntries(PIVOT_COMPONENTS.map((item) => [item.key, item]));

function picoFieldChanged(baseline, display, key) {
  return String(baseline?.[key] || '').trim() !== String(display?.[key] || '').trim();
}

function isVariantFieldChanged(comparePico, displayPico, key, activeVariant) {
  if (picoFieldChanged(comparePico, displayPico, key)) return true;
  return (activeVariant?.softPinnedChanges || []).includes(key);
}

function resolveDisplayPico(activeVariantIndex, pivotCandidates, currentPico) {
  if (activeVariantIndex <= 0) return currentPico;
  const variant = pivotCandidates[activeVariantIndex - 1];
  return variant?.spec || currentPico;
}

function RequirementBadge({ requirement }) {
  const label = getRequirementBadge(requirement);
  const style =
    requirement === 'optional'
      ? { background: 'var(--tnx-neutral-bg)', color: 'var(--tnx-text-muted)' }
      : requirement === 'recommended'
        ? { background: 'var(--tnx-warn-bg)', color: 'var(--tnx-warn-text)' }
        : { background: 'var(--tnx-blue-light)', color: 'var(--tnx-blue)' };

  return (
    <span className="rounded px-1.5 py-0.5 text-[9px] font-medium uppercase tracking-wide" style={style}>
      {label}
    </span>
  );
}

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

function ApplyVariantModal({ variant, onConfirm, onCancel }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ background: 'rgba(0, 0, 0, 0.4)' }}>
      <div className="w-full max-w-md rounded border p-4 shadow-lg" style={{ borderColor: 'var(--tnx-border)', background: 'var(--tnx-surface)' }}>
        <h4 className="text-[13px] font-medium" style={{ color: 'var(--tnx-text-primary)' }}>Apply pivot variant?</h4>
        <p className="mt-2 text-[11px] leading-relaxed" style={{ color: 'var(--tnx-text-secondary)' }}>
          Applying &ldquo;{variant.label}&rdquo; will clear your prior work search, gap statement, and PICO Reviewer results. You&apos;ll need to re-run these steps. Continue?
        </p>
        <div className="mt-4 flex justify-end gap-2">
          <button type="button" onClick={onCancel} className="rounded px-3 py-1.5 text-[11px] font-medium" style={{ background: 'var(--tnx-neutral-bg)', color: 'var(--tnx-text-secondary)' }}>Cancel</button>
          <button type="button" onClick={onConfirm} className="rounded px-3 py-1.5 text-[11px] font-medium" style={{ background: 'var(--tnx-blue)', color: 'var(--tnx-blue-text)' }}>Continue</button>
        </div>
      </div>
    </div>
  );
}

function SyncNotice({ message }) {
  return (
    <div
      className="mb-3 flex items-start gap-2 rounded border px-2.5 py-2 text-[10px] leading-relaxed"
      style={{ borderColor: 'var(--tnx-warn-border)', background: 'var(--tnx-warn-bg)', color: 'var(--tnx-warn-text)' }}
    >
      <RefreshCw size={12} className="mt-0.5 shrink-0" />
      <span>{message}</span>
    </div>
  );
}

function StudyTypeCell({ studyTypeId }) {
  const studyType = getStudyType(studyTypeId);
  return (
    <div className="rounded border px-2.5 py-2" style={{ borderColor: 'var(--tnx-border)', background: 'var(--tnx-neutral-bg)' }}>
      <p className="text-[9px] font-medium uppercase tracking-wide" style={{ color: 'var(--tnx-text-muted)' }}>Study type</p>
      <p className="mt-0.5 text-[11px] font-medium" style={{ color: 'var(--tnx-text-primary)' }}>{studyType?.name || 'Not selected'}</p>
      {studyType && (
        <p className="mt-0.5 text-[10px]" style={{ color: 'var(--tnx-text-muted)' }}>
          {studyType.trinetxFunction} · PSM {studyType.psmRequired ? 'required' : 'optional'}
        </p>
      )}
    </div>
  );
}

function TherapeuticAreaCell({ therapeuticArea }) {
  const areaLabel = formatTherapeuticAreaLabel(therapeuticArea?.primary, therapeuticArea?.secondary);
  return (
    <div className="rounded border px-2.5 py-2" style={{ borderColor: 'var(--tnx-border)', background: 'var(--tnx-neutral-bg)' }}>
      <p className="text-[9px] font-medium uppercase tracking-wide" style={{ color: 'var(--tnx-text-muted)' }}>Therapeutic area</p>
      <p className="mt-0.5 text-[11px] font-medium" style={{ color: 'var(--tnx-text-primary)' }}>{areaLabel || 'Not selected'}</p>
    </div>
  );
}

function ProjectContextSummary({ rawIdea, studyTypeId, therapeuticArea, summaryRef }) {
  return (
    <section
      ref={summaryRef}
      className="rounded-lg border p-4"
      style={{ background: 'var(--tnx-surface)', borderColor: 'var(--tnx-border)' }}
    >
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <StudyTypeCell studyTypeId={studyTypeId} />
        <TherapeuticAreaCell therapeuticArea={therapeuticArea} />
      </div>
      {rawIdea.trim() && (
        <p
          className="mt-3 rounded border px-3 py-2 text-[12px] leading-relaxed"
          style={{
            borderColor: 'var(--tnx-border-light)',
            background: 'var(--tnx-neutral-bg)',
            color: 'var(--tnx-text-primary)'
          }}
        >
          {rawIdea.trim()}
        </p>
      )}
    </section>
  );
}

function StudyComponentsRefine({
  displayPico,
  comparePico,
  pivotAxes,
  studyType,
  picoReview,
  hasSearchResults,
  pivotNeedsRefresh,
  previewMode,
  cascadeWarning,
  pivotLoading,
  canGeneratePivot,
  pivotGenerateHint,
  pivotCandidates,
  activeVariantIndex,
  activeVariant,
  customPivotPrompt,
  onCustomPivotPromptChange,
  canSuggestPivotPrompt,
  suggestPivotPromptHint,
  suggestingPivotPrompt,
  onSuggestCustomPivotPrompt,
  noveltyFlag,
  onGeneratePivot,
  onVariantIndexChange,
  onApplyVariant,
  onTogglePivot,
  onSave
}) {
  return (
    <div className="w-full">
      {cascadeWarning && (
        <div className="mb-3">
          <SyncNotice message={cascadeWarning} />
        </div>
      )}
      <div className={`mb-3 grid grid-cols-1 gap-2 sm:grid-cols-2 ${pivotNeedsRefresh && !previewMode ? 'opacity-80' : ''}`}>
        {DESCRIPTOR_PICO_ORDER.map((key) => {
          const { label, badge } = picoComponentByKey[key];
          const isPivot = !previewMode && pivotAxes[key]?.pinned === true;
          const softPinned = !previewMode && pivotAxes[key]?.softPinned === true;
          const optionalEmpty = isOptionalEmptyPicoField(key, displayPico, studyType);
          const changed = previewMode && isVariantFieldChanged(comparePico, displayPico, key, activeVariant);
          return (
            <PicoReviewTile
              key={`${activeVariantIndex}-${key}`}
              fieldKey={key}
              label={label}
              badge={badge}
              value={displayPico[key]}
              review={hasSearchResults && !previewMode ? picoReview : null}
              studyTypeId={studyType}
              isPivot={isPivot}
              softPinned={softPinned}
              optionalEmpty={optionalEmpty}
              previewMode={previewMode}
              fieldChanged={changed}
              onTogglePivot={() => onTogglePivot(key)}
              onSave={onSave}
            />
          );
        })}
      </div>
      <PivotVariantStepper
        pivotCandidates={pivotCandidates}
        activeVariantIndex={activeVariantIndex}
        customPivotPrompt={customPivotPrompt}
        onCustomPivotPromptChange={onCustomPivotPromptChange}
        onVariantIndexChange={onVariantIndexChange}
        onApplyVariant={onApplyVariant}
        pivotAxes={pivotAxes}
        canSuggestPivotPrompt={canSuggestPivotPrompt}
        suggestPivotPromptHint={suggestPivotPromptHint}
        suggestingPivotPrompt={suggestingPivotPrompt}
        onSuggestCustomPivotPrompt={onSuggestCustomPivotPrompt}
        onTogglePivotAxis={onTogglePivot}
      />
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={onGeneratePivot}
          disabled={pivotLoading || !canGeneratePivot}
          title={pivotGenerateHint}
          className="inline-flex items-center gap-2 rounded px-3 py-2 text-[12px] font-medium disabled:cursor-not-allowed"
          style={{
            background: !canGeneratePivot ? 'var(--tnx-neutral-bg)' : pivotNeedsRefresh ? 'var(--tnx-warn-bg)' : 'var(--tnx-blue)',
            color: !canGeneratePivot ? 'var(--tnx-text-muted)' : pivotNeedsRefresh ? 'var(--tnx-warn-text)' : 'var(--tnx-blue-text)',
            border: !canGeneratePivot ? '1px solid var(--tnx-border)' : pivotNeedsRefresh ? '1px solid var(--tnx-warn-border)' : 'none'
          }}
        >
          {pivotLoading ? <Loader2 size={14} className="animate-spin" /> : <Shuffle size={14} />}
          Generate pivot variants
        </button>
      </div>
      {noveltyFlag === 'high' && !pivotCandidates.length && (
        <p className="mb-3 rounded px-2 py-1.5 text-[11px]" style={{ background: 'var(--tnx-warn-bg)', color: 'var(--tnx-warn-text)' }}>
          High overlap detected — consider pivoting one or more components before continuing.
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
  const [fieldLoading, setFieldLoading] = useState({});
  const [error, setError] = useState('');
  const [editBlockers, setEditBlockers] = useState([]);
  const [pendingStudyType, setPendingStudyType] = useState(null);
  const [noveltyLoading, setNoveltyLoading] = useState(false);
  const [pivotLoading, setPivotLoading] = useState(false);
  const [pivotNeedsRefresh, setPivotNeedsRefresh] = useState(false);
  const [researchNeedsRefresh, setResearchNeedsRefresh] = useState(false);
  const [pendingVariant, setPendingVariant] = useState(null);
  const [customPivotPrompt, setCustomPivotPrompt] = useState('');
  const [suggestingPivotPrompt, setSuggestingPivotPrompt] = useState(false);

  const requirements = getPicoRequirements(state.studyType);
  const noveltyCheck = state.projectIntel?.checks?.novelty;
  const priorWork = noveltyCheck?.priorWork || [];
  const pivotCandidates = state.pivotCandidates || [];

  const rawVariantIndex = state.activeVariantIndex ?? 0;
  const activeVariantIndex =
    pivotCandidates.length > 0
      ? Math.min(Math.max(rawVariantIndex, 0), pivotCandidates.length)
      : 0;
  const setActiveVariantIndex = (index) => updateField('activeVariantIndex', index);
  const noveltyFlag =
    noveltyCheck?.status === 'fail' ? 'high' : noveltyCheck?.status === 'warn' ? 'adjacent' : noveltyCheck ? 'novel' : null;
  const axisKeys = PICO_CASCADE;
  const hasSearchResults = priorWork.length > 0;
  const hasPivotSelection = axisKeys.some((key) => state.pivotAxes[key]?.pinned === false);
  const hasRunPriorWorkSearch = Boolean(noveltyCheck);
  const canGeneratePivot = hasPivotSelection && hasRunPriorWorkSearch;
  const canSuggestPivotPrompt = hasRunPriorWorkSearch;
  const suggestPivotPromptHint = !hasRunPriorWorkSearch
    ? 'Search prior work first to enable AI pivot direction suggestions'
    : undefined;
  const pivotGenerateHint = !hasRunPriorWorkSearch
    ? 'Search prior work before generating pivot variants'
    : !hasPivotSelection
      ? 'Mark at least one PICO component for pivot first'
      : undefined;
  const pivotedAxis = axisKeys.find((key) => state.pivotAxes[key]?.pinned === false);
  const cascadeWarning = pivotedAxis ? buildCascadeWarning(state.pivotAxes, pivotedAxis) : '';
  const previewMode = activeVariantIndex > 0 && pivotCandidates.length > 0;
  const activeVariant = previewMode ? pivotCandidates[activeVariantIndex - 1] : null;
  const comparePico = state.pivotBaselinePico || state.pico;
  const displayPico = resolveDisplayPico(activeVariantIndex, pivotCandidates, state.pico);

  const setupReady = isProjectSetupReady(state);
  const setupConfirmed = isProjectSetupConfirmed(state);
  const showComponentsEdit = builderStage === 'components-edit';
  const showRefine = isRefineStage(builderStage);
  const showResearch = showResearchStage(builderStage);

  const contextSummaryRef = useRef(null);
  const prevSetupConfirmedRef = useRef(setupConfirmed);
  const autoExtractRef = useRef(false);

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

  const handlePicoChange = (key, value) => {
    const nextPico = { ...state.pico, [key]: value };
    updatePico({ [key]: value });
    applyWarnings(nextPico);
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
      const result = await apiClient.extractPico({ rawIdea: idea, regenerate: true });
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
      setBuilderStage('components-edit');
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
      contextSummaryRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
    prevSetupConfirmedRef.current = setupConfirmed;
  }, [setupConfirmed]);

  const generateField = async (field) => {
    if (!state.rawIdea.trim()) {
      setError('Enter your research idea first.');
      return;
    }
    setFieldLoading((prev) => ({ ...prev, [field]: true }));
    setError('');
    try {
      const result = await apiClient.extractPicoField({
        field,
        rawIdea: state.rawIdea,
        studyType: state.studyType,
        therapeuticArea: state.therapeuticArea,
        pico: state.pico
      });
      const nextPico = { ...state.pico, [field]: result.value || '' };
      updatePico({ [field]: result.value || '' });
      applyWarnings(nextPico);
    } catch (err) {
      setError(err.message || `Failed to generate ${field}`);
    } finally {
      setFieldLoading((prev) => ({ ...prev, [field]: false }));
    }
  };

  const handleContinueFromEdit = () => {
    const blockers = getPicoBlockers(state);
    if (blockers.length && !isGatesBypassed(state)) {
      setEditBlockers(blockers);
      return;
    }
    setEditBlockers([]);
    setBuilderStage('research');
  };

  const applySearchResult = (result, check) => {
    setProjectIntel({ checks: { novelty: check } });
    const gap = gapFromApiResult(result);
    if (gap) updateGap(gap);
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

  const runNoveltyCheck = async () => {
    setNoveltyLoading(true);
    setError('');
    try {
      const result = await apiClient.panelNovelty({
        pico: state.pico,
        studyType: state.studyType,
        therapeuticArea: state.therapeuticArea,
        rawIdea: state.rawIdea,
        confidence: 'live'
      });
      applySearchResult(result.raw || result, result.check);
      setResearchNeedsRefresh(false);
      setPivotNeedsRefresh(true);
      const gap = gapFromApiResult(result.raw || result) || state.gap;
      await runPicoReviewWithData({ pico: state.pico, gap, priorWork: result.priorWork || [] });
    } catch (err) {
      setError(err.message || 'Novelty check failed');
    } finally {
      setNoveltyLoading(false);
    }
  };

  const togglePivot = (axis) => {
    const nextPivotAxes = applyPivotToggle(state.pivotAxes, axis, state.pico[axis] || '');
    updateField('pivotAxes', nextPivotAxes);
    setPivotNeedsRefresh(true);
    setActiveVariantIndex(0);
  };

  const suggestCustomPivotPrompt = async () => {
    if (!hasRunPriorWorkSearch) return;
    setSuggestingPivotPrompt(true);
    setError('');
    try {
      const { pinnedAxes, softPinnedAxes, pivotAxes } = splitPivotAxes(state.pivotAxes, axisKeys);
      const softPinnedValues = softPinnedAxes.reduce((acc, key) => {
        acc[key] = state.pico[key] || '';
        return acc;
      }, {});
      const result = await apiClient.suggestPivotPrompt({
        rawIdea: state.rawIdea,
        pico: {
          population: state.pico.population,
          exposure: state.pico.exposure,
          comparator: state.pico.comparator,
          outcome: state.pico.outcome
        },
        studyType: state.studyType,
        therapeuticArea: state.therapeuticArea,
        gap: state.gap,
        priorWork,
        pinnedAxes,
        softPinnedAxes,
        softPinnedValues,
        pivotAxes
      });
      setCustomPivotPrompt(result.prompt || '');
    } catch (err) {
      setError(err.message || 'Failed to suggest pivot direction');
    } finally {
      setSuggestingPivotPrompt(false);
    }
  };

  const generateVariants = async () => {
    if (!hasRunPriorWorkSearch) {
      setError('Search prior work before generating pivot variants.');
      return;
    }
    if (!hasPivotSelection) {
      setError('Mark at least one PICO component for pivot first.');
      return;
    }
    setPivotLoading(true);
    setError('');
    try {
      const { pinnedAxes, softPinnedAxes, pivotAxes } = splitPivotAxes(state.pivotAxes, axisKeys);
      const softPinnedValues = softPinnedAxes.reduce((acc, key) => {
        acc[key] = state.pico[key] || '';
        return acc;
      }, {});
      const result = await apiClient.generatePivot({
        pico: {
          population: state.pico.population,
          exposure: state.pico.exposure,
          comparator: state.pico.comparator,
          outcome: state.pico.outcome
        },
        pinnedAxes,
        softPinnedAxes,
        softPinnedValues,
        pivotAxes,
        priorWork,
        studyType: state.studyType,
        gap: state.gap,
        therapeuticArea: state.therapeuticArea,
        customPivotPrompt: customPivotPrompt.trim() || undefined
      });
      const variants = result.variants || [];
      updateField('pivotBaselinePico', { ...state.pico });
      updateField('pivotCandidates', variants);
      updateField('activeVariantIndex', variants.length > 0 ? 1 : 0);
      setPivotNeedsRefresh(false);
    } catch (err) {
      setError(err.message || 'Pivot generation failed');
    } finally {
      setPivotLoading(false);
    }
  };

  const useVariant = (variant) => {
    const spec = variant.spec || variant;
    updatePico({
      population: spec.population ?? state.pico.population,
      exposure: spec.exposure ?? state.pico.exposure,
      comparator: spec.comparator ?? state.pico.comparator,
      outcome: spec.outcome ?? state.pico.outcome
    });
    updateField('pivotCandidates', []);
    setProjectIntel({ checks: { novelty: null } });
    updateGap(createEmptyGap());
    updateField('picoReview', null);
    updateField('picoReviewStale', true);
    setResearchNeedsRefresh(true);
    setPivotNeedsRefresh(true);
    updateField('activeVariantIndex', 0);
    updateField('pivotBaselinePico', null);
    setPendingVariant(null);
  };

  const handlePicoFieldSave = async (field, value) => {
    updatePico({ [field]: value });
    setResearchNeedsRefresh(true);
    updateField('picoReviewStale', true);
    setActiveVariantIndex(0);
    const nextPico = { ...state.pico, [field]: value };
    await runPicoReviewWithData({ pico: nextPico, gap: state.gap, priorWork });
  };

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
      description="Describe your research idea, build study components, then search prior work and explore pivot variations."
      continueLabel="Continue to Timeframe & Feasibility"
      onContinue={handleContinueToFeasibility}
    >
      <div className="space-y-4">
        <div className="tnx-reveal">
          <ProjectContextSummary
            summaryRef={contextSummaryRef}
            rawIdea={state.rawIdea}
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

        {state.picoWarnings?.map((w) => (
          <p key={w} className="rounded px-2 py-1 text-[11px]" style={{ background: 'var(--tnx-warn-bg)', color: 'var(--tnx-warn-text)' }}>
            {w}
          </p>
        ))}

        <RevealSection show={showComponentsEdit || showRefine}>
          <SectionTile
            step={2}
            totalSteps={3}
            title="Study components"
            subtitle={
              showRefine
                ? 'Mark PICO fields for pivot, generate variations, and step through them below.'
                : 'Confirm PICO fields — or edit manually.'
            }
          >
            <MorphPanel show={showComponentsEdit && !showRefine}>
              <div className="space-y-5">
                <section>
                  <h4 className="mb-1 text-[12px] font-medium">PICo components</h4>
                  <p className="mb-4 text-[11px]" style={{ color: 'var(--tnx-text-secondary)' }}>
                    {state.studyType ? getPicoHelperText(state.studyType) : 'Select a study type to see which PICo fields are required.'}
                  </p>
                  <div className="space-y-4">
                    {PICO_FIELDS.map(([key, label]) => (
                      <div key={key}>
                        <div className="mb-1 flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <label className="text-[11px] font-medium">{label}</label>
                            {state.studyType && <RequirementBadge requirement={requirements[key]} />}
                          </div>
                          <button
                            type="button"
                            onClick={() => generateField(key)}
                            disabled={fieldLoading[key] || !state.rawIdea.trim()}
                            className="inline-flex items-center gap-1 rounded px-2 py-1 text-[10px] disabled:opacity-50"
                            style={{ background: 'var(--tnx-neutral-bg)', color: 'var(--tnx-text-secondary)' }}
                          >
                            {fieldLoading[key] ? <Loader2 size={11} className="animate-spin" /> : <Sparkles size={11} />}
                            AI
                          </button>
                        </div>
                        <textarea
                          value={state.pico[key] || ''}
                          onChange={(e) => handlePicoChange(key, e.target.value)}
                          rows={2}
                          className="w-full rounded border px-3 py-2 text-[12px]"
                          style={{ borderColor: 'var(--tnx-border)' }}
                          placeholder={`Enter ${label.toLowerCase()}…`}
                        />
                      </div>
                    ))}
                  </div>
                </section>

                {editBlockers.length > 0 && (
                  <ul className="rounded border px-3 py-2 text-[11px]" style={{ borderColor: 'var(--tnx-warn-border)', background: 'var(--tnx-warn-bg)', color: 'var(--tnx-warn-text)' }}>
                    {editBlockers.map((item) => (
                      <li key={item}>• {item}</li>
                    ))}
                  </ul>
                )}

                <div className="flex justify-end border-t pt-4" style={{ borderColor: 'var(--tnx-border-light)' }}>
                  <button
                    type="button"
                    onClick={handleContinueFromEdit}
                    disabled={!isGatesBypassed(state) && !isPicoCoreComplete(state.pico, state.studyType)}
                    className="inline-flex items-center gap-1 rounded px-4 py-2 text-[12px] font-medium disabled:cursor-not-allowed disabled:opacity-50"
                    style={{ background: 'var(--tnx-blue)', color: 'var(--tnx-blue-text)' }}
                  >
                    Continue
                    <ChevronRight size={14} />
                  </button>
                </div>
              </div>
            </MorphPanel>

            <MorphPanel show={showRefine}>
              <StudyComponentsRefine
                displayPico={displayPico}
                comparePico={comparePico}
                pivotAxes={state.pivotAxes}
                studyType={state.studyType}
                picoReview={state.picoReview}
                hasSearchResults={hasSearchResults}
                pivotNeedsRefresh={pivotNeedsRefresh}
                previewMode={previewMode}
                cascadeWarning={cascadeWarning}
                pivotLoading={pivotLoading}
                canGeneratePivot={canGeneratePivot}
                pivotGenerateHint={pivotGenerateHint}
                pivotCandidates={pivotCandidates}
                activeVariantIndex={activeVariantIndex}
                activeVariant={activeVariant}
                customPivotPrompt={customPivotPrompt}
                onCustomPivotPromptChange={setCustomPivotPrompt}
                canSuggestPivotPrompt={canSuggestPivotPrompt}
                suggestPivotPromptHint={suggestPivotPromptHint}
                suggestingPivotPrompt={suggestingPivotPrompt}
                onSuggestCustomPivotPrompt={suggestCustomPivotPrompt}
                noveltyFlag={noveltyFlag}
                onGeneratePivot={generateVariants}
                onVariantIndexChange={setActiveVariantIndex}
                onApplyVariant={(v) => setPendingVariant(v)}
                onTogglePivot={togglePivot}
                onSave={handlePicoFieldSave}
              />
            </MorphPanel>
          </SectionTile>
        </RevealSection>

        <RevealSection show={showResearch} delayMs={150}>
          <SectionTile
            step={3}
            totalSteps={3}
            title="Research gap & prior work"
            subtitle="Search prior work to generate your gap statement and review related studies."
          >
            <div className="grid min-h-[24rem] grid-cols-1 gap-6 lg:grid-cols-2 lg:gap-0">
              <div className="flex flex-col pr-0 lg:pr-5">
                <PanelHeader
                  title="Research gap"
                  subtitle="Generated when you search prior work. Hover citation numbers for source excerpts."
                  refreshRecommended={researchNeedsRefresh}
                />
                <button
                  type="button"
                  onClick={runNoveltyCheck}
                  disabled={noveltyLoading}
                  className="mb-3 inline-flex w-full items-center justify-center gap-2 rounded px-3 py-2.5 text-[12px] font-medium sm:w-auto"
                  style={{
                    background: researchNeedsRefresh ? 'var(--tnx-warn-bg)' : 'var(--tnx-blue)',
                    color: researchNeedsRefresh ? 'var(--tnx-warn-text)' : 'var(--tnx-blue-text)',
                    border: researchNeedsRefresh ? '1px solid var(--tnx-warn-border)' : 'none'
                  }}
                >
                  {noveltyLoading ? <Loader2 size={14} className="animate-spin" /> : <Search size={14} />}
                  Search prior work
                </button>
                <div className={researchNeedsRefresh ? 'opacity-80' : ''}>
                  <GapStatementFields compact gap={state.gap} priorWork={priorWork} />
                </div>
                {noveltyFlag && !researchNeedsRefresh && (
                  <p className="mt-3 rounded px-3 py-2 text-[12px] font-medium" style={{ background: 'var(--tnx-neutral-bg)' }}>
                    {FLAG_LABELS[noveltyFlag] || noveltyFlag}
                  </p>
                )}
              </div>
              <div className="flex flex-col pl-0 lg:border-l lg:pl-5" style={{ borderColor: 'var(--tnx-border-light)' }}>
                <PanelHeader
                  title="Prior work"
                  subtitle="Studies ranked by relevance to your proposed idea."
                  refreshRecommended={researchNeedsRefresh}
                />
                <div className={`min-h-0 flex-1 overflow-y-auto pr-1 ${researchNeedsRefresh ? 'opacity-80' : ''}`}>
                  {!hasSearchResults && !noveltyLoading && (
                    <p className="rounded border border-dashed px-4 py-8 text-center text-[11px]" style={{ borderColor: 'var(--tnx-border)', color: 'var(--tnx-text-muted)' }}>
                      Run a search to see prior work ranked by relevance to your proposed idea.
                    </p>
                  )}
                  {noveltyLoading && (
                    <p className="rounded border border-dashed px-4 py-8 text-center text-[11px]" style={{ borderColor: 'var(--tnx-border)', color: 'var(--tnx-text-muted)' }}>
                      Searching for relevant studies…
                    </p>
                  )}
                  <ResearchDocumentList documents={priorWork} gap={state.gap} />
                </div>
              </div>
            </div>
          </SectionTile>
        </RevealSection>
      </div>

      {pendingStudyType && (
        <StudyTypeChangeModal onConfirm={confirmStudyTypeChange} onCancel={() => setPendingStudyType(null)} />
      )}
      {pendingVariant && (
        <ApplyVariantModal
          variant={pendingVariant}
          onConfirm={() => useVariant(pendingVariant)}
          onCancel={() => setPendingVariant(null)}
        />
      )}
    </ToolShell>
  );
}
