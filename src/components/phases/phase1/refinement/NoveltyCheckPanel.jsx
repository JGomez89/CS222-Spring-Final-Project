import { useEffect, useRef, useState } from 'react';
import { Loader2, ArrowRight, Shuffle } from 'lucide-react';
import { apiClient } from '../../../../utils/api.js';
import { gapFromApiResult } from '../../../../utils/gapStatement.js';
import { GapStatementFields } from '../../../shared/GapStatementFields.jsx';
import { PivotVariantStepper } from '../../../shared/PivotVariantStepper.jsx';

export function NoveltyCheckPanel({
  pico,
  studyType,
  therapeuticArea,
  rawIdea,
  researchCorpus,
  onNoveltyComplete,
  onPhase2Ready,
  onPivot
}) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [result, setResult] = useState(null);
  const [gap, setGap] = useState(null);
  const [showPivot, setShowPivot] = useState(false);
  const ranRef = useRef(false);

  useEffect(() => {
    if (ranRef.current || !researchCorpus?.pmids?.length) return;
    ranRef.current = true;
    runSynthesis();
  }, [researchCorpus, pico]);

  async function runSynthesis() {
    setLoading(true);
    setError(null);
    try {
      const synth = await apiClient.panelNoveltySynthesize({
        pico,
        studyType,
        therapeuticArea,
        rawIdea,
        pmids: researchCorpus.pmids,
        researchRunId: researchCorpus.researchRunId
      });
      const noveltyCheck = synth.check || synth.raw || synth;
      const nextGap = gapFromApiResult(synth.raw || synth) || null;
      setResult(synth.raw || synth);
      setGap(nextGap);
      onNoveltyComplete?.({ noveltyCheck, gap: nextGap });
    } catch (err) {
      const msg = err?.response?.data?.error || err.message || 'Synthesis failed.';
      setError(msg);
    } finally {
      setLoading(false);
    }
  }

  const saturated = result?.noveltyFlag === 'high';

  return (
    <div
      className="mt-6 rounded border p-4"
      style={{ borderColor: 'var(--tnx-border)', background: 'var(--tnx-surface)' }}
    >
      <h3 className="text-[12px] font-medium">Novelty check</h3>
      <p className="mt-1 text-[10px]" style={{ color: 'var(--tnx-text-secondary)' }}>
        Synthesizing research gap from your refined PICO…
      </p>

      {loading && (
        <div className="mt-4 flex items-center gap-2 text-[11px]" style={{ color: 'var(--tnx-text-secondary)' }}>
          <Loader2 size={14} className="animate-spin" />
          Running novelty synthesis…
        </div>
      )}

      {error && (
        <div className="mt-4">
          <p className="text-[11px]" style={{ color: 'var(--tnx-warn-text)' }}>{error}</p>
          <button
            type="button"
            onClick={() => { ranRef.current = false; runSynthesis(); }}
            className="mt-2 text-[10px] font-medium underline"
            style={{ color: 'var(--tnx-teal)' }}
          >
            Retry synthesis
          </button>
        </div>
      )}

      {gap && !loading && (
        <div className="mt-4">
          <GapStatementFields gap={gap} priorWork={result?.priorWork || []} />
        </div>
      )}

      {result && !loading && !saturated && (
        <button
          type="button"
          onClick={onPhase2Ready}
          className="mt-4 inline-flex items-center gap-2 rounded px-4 py-2 text-[11px] font-medium"
          style={{ background: 'var(--tnx-teal)', color: '#fff' }}
        >
          Ready for Phase 2
          <ArrowRight size={14} />
        </button>
      )}

      {result && !loading && saturated && (
        <div className="mt-4">
          <p className="text-[11px]" style={{ color: 'var(--tnx-warn-text)' }}>
            High overlap detected — consider pivoting your research question.
          </p>
          <button
            type="button"
            onClick={() => setShowPivot(true)}
            className="mt-3 inline-flex items-center gap-2 rounded px-3 py-1.5 text-[11px] font-medium"
            style={{ background: 'var(--tnx-warn-bg)', color: 'var(--tnx-warn-text)' }}
          >
            <Shuffle size={12} />
            Pivot?
          </button>
          {showPivot && (
            <div className="mt-4">
              <PivotVariantStepper
                currentPico={pico}
                noveltyVerdict="fail"
                onGenerate={onPivot?.onGenerate}
                onPreview={onPivot?.onPreview}
                onCommit={onPivot?.onCommit}
                hasRunPriorWork
                autoExpandNonce={1}
              />
            </div>
          )}
        </div>
      )}
    </div>
  );
}
