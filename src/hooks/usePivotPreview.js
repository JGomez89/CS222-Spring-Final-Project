import { useCallback, useEffect, useRef, useState } from 'react';
import { valuesToPico } from '../utils/pivotAdapters.js';
import { applyPivotToggle, clonePivotAxes, PICO_CASCADE } from '../utils/pivotCascade.js';

const PICO_KEYS = ['population', 'exposure', 'comparator', 'outcome'];

export function computeChangedKeys(baseline, proposed) {
  if (!baseline || !proposed) return [];
  return PICO_KEYS.filter(
    (key) => String(baseline[key] || '').trim() !== String(proposed[key] || '').trim()
  );
}

function resolveVariantPico(variant) {
  if (!variant) return null;
  return variant.spec || valuesToPico(variant);
}

function snapshotPico(pico) {
  return PICO_KEYS.reduce((acc, key) => {
    acc[key] = String(pico?.[key] ?? '');
    return acc;
  }, {});
}

export function usePivotPreview({
  containerRef,
  pivotButtonRef,
  baselinePico,
  baselinePivotAxes,
  axisKeys = PICO_CASCADE,
  onGenerate,
  onCommit,
  hasRunPriorWork = false
}) {
  const [previewActive, setPreviewActive] = useState(false);
  const [uiState, setUiState] = useState('idle');
  const [variant, setVariant] = useState(null);
  const [previousVariant, setPreviousVariant] = useState(null);
  const [previewPivotAxes, setPreviewPivotAxes] = useState(null);
  const [previousPreviewPivotAxes, setPreviousPreviewPivotAxes] = useState(null);
  const [previewBaselinePico, setPreviewBaselinePico] = useState(null);
  const [latestChangedKeys, setLatestChangedKeys] = useState([]);
  const [customInstruction, setCustomInstruction] = useState('');
  const [instructionExpanded, setInstructionExpanded] = useState(false);
  const [committing, setCommitting] = useState(false);
  const generatingRef = useRef(false);
  const variantRef = useRef(null);
  const previewPivotAxesRef = useRef(null);
  const previewBaselinePicoRef = useRef(null);
  const instructionRef = useRef(null);

  useEffect(() => {
    variantRef.current = variant;
  }, [variant]);

  useEffect(() => {
    previewPivotAxesRef.current = previewPivotAxes;
  }, [previewPivotAxes]);

  const resolvedProposed = resolveVariantPico(variant);

  const resetPreview = useCallback(() => {
    setPreviewActive(false);
    setUiState('idle');
    setVariant(null);
    setPreviousVariant(null);
    setPreviewPivotAxes(null);
    setPreviousPreviewPivotAxes(null);
    setPreviewBaselinePico(null);
    previewBaselinePicoRef.current = null;
    setLatestChangedKeys([]);
    setCommitting(false);
    setInstructionExpanded(false);
  }, []);

  const runGenerate = useCallback(
    async (instruction, { saveUndo = false } = {}) => {
      if (generatingRef.current || !onGenerate) return;
      if (saveUndo && variantRef.current) {
        setPreviousVariant(variantRef.current);
        if (previewPivotAxesRef.current) {
          setPreviousPreviewPivotAxes(clonePivotAxes(previewPivotAxesRef.current, axisKeys));
        }
      }
      generatingRef.current = true;
      setUiState('loading');
      try {
        const result = await onGenerate(instruction, {
          previewPivotAxes: previewPivotAxesRef.current
        });
        if (result?.conflictMessage) {
          setUiState('error');
        } else if (result?.suggestion) {
          const newPico = resolveVariantPico(result.suggestion);
          const compareAgainst = saveUndo && variantRef.current
            ? resolveVariantPico(variantRef.current)
            : previewBaselinePicoRef.current ?? baselinePico;
          setLatestChangedKeys(
            newPico && compareAgainst ? computeChangedKeys(compareAgainst, newPico) : []
          );
          setVariant(result.suggestion);
          setUiState('ready');
        } else {
          setUiState('error');
        }
      } catch {
        setUiState('error');
      } finally {
        generatingRef.current = false;
      }
    },
    [axisKeys, baselinePico, onGenerate]
  );

  const openPivot = useCallback(() => {
    if (!hasRunPriorWork) return;
    const picoSnapshot = snapshotPico(baselinePico);
    previewBaselinePicoRef.current = picoSnapshot;
    setPreviewBaselinePico(picoSnapshot);
    const axes = clonePivotAxes(baselinePivotAxes, axisKeys);
    previewPivotAxesRef.current = axes;
    setPreviewPivotAxes(axes);
    setPreviewActive(true);
    runGenerate(customInstruction);
  }, [axisKeys, baselinePico, baselinePivotAxes, customInstruction, hasRunPriorWork, runGenerate]);

  const shuffle = useCallback(() => {
    if (uiState === 'loading' || committing) return;
    runGenerate(customInstruction, { saveUndo: true });
  }, [uiState, committing, customInstruction, runGenerate]);

  const undo = useCallback(() => {
    if (!previousVariant || uiState === 'loading' || committing) return;
    setVariant(previousVariant);
    setPreviousVariant(null);
    if (previousPreviewPivotAxes) {
      const restoredAxes = clonePivotAxes(previousPreviewPivotAxes, axisKeys);
      previewPivotAxesRef.current = restoredAxes;
      setPreviewPivotAxes(restoredAxes);
      setPreviousPreviewPivotAxes(null);
    }
    setLatestChangedKeys([]);
    setUiState('ready');
  }, [axisKeys, committing, previousPreviewPivotAxes, previousVariant, uiState]);

  const togglePreviewPivotAxis = useCallback((axis, picoValue) => {
    setPreviewPivotAxes((prev) => {
      if (!prev) return prev;
      const next = applyPivotToggle(prev, axis, picoValue);
      previewPivotAxesRef.current = next;
      return next;
    });
  }, []);

  const abort = useCallback(() => {
    resetPreview();
    requestAnimationFrame(() => pivotButtonRef?.current?.focus());
  }, [resetPreview, pivotButtonRef]);

  const commit = useCallback(async () => {
    if (!variant || uiState !== 'ready' || committing) return;
    setCommitting(true);
    try {
      await onCommit(variant, {
        previewPivotAxes: previewPivotAxesRef.current,
        previewBaselinePico: previewBaselinePicoRef.current
      });
      resetPreview();
      requestAnimationFrame(() => pivotButtonRef?.current?.focus());
    } catch {
      setUiState('error');
      setCommitting(false);
    }
  }, [variant, uiState, committing, onCommit, resetPreview, pivotButtonRef]);

  useEffect(() => {
    if (!previewActive) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') abort();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [previewActive, abort]);

  useEffect(() => {
    if (!previewActive) return undefined;
    const onMouseDown = (e) => {
      if (containerRef?.current && !containerRef.current.contains(e.target)) {
        abort();
      }
    };
    document.addEventListener('mousedown', onMouseDown);
    return () => document.removeEventListener('mousedown', onMouseDown);
  }, [previewActive, abort, containerRef]);

  const toggleInstruction = useCallback(() => {
    setInstructionExpanded((prev) => {
      const next = !prev;
      if (next) {
        requestAnimationFrame(() => instructionRef.current?.focus());
      }
      return next;
    });
  }, []);

  return {
    previewActive,
    uiState,
    variant,
    proposedPico: resolvedProposed,
    latestChangedKeys,
    previewBaselinePico,
    previewPivotAxes,
    previewPivotAxesRef,
    customInstruction,
    setCustomInstruction,
    instructionExpanded,
    instructionRef,
    committing,
    openPivot,
    shuffle,
    undo,
    togglePreviewPivotAxis,
    canUndo: Boolean(previousVariant),
    commit,
    abort,
    toggleInstruction
  };
}
