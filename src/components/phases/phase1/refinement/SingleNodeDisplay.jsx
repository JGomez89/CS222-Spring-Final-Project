import { useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { BreadcrumbPath } from './BreadcrumbPath.jsx';
import { MentorTextPanel } from './MentorTextPanel.jsx';
import { OptionCard } from './OptionCard.jsx';
import { CitationModal } from './CitationModal.jsx';
import { DeepeningModal } from './DeepeningModal.jsx';
import { VersionHistoryDrawer } from './VersionHistoryDrawer.jsx';
import { NoveltyCheckPanel } from './NoveltyCheckPanel.jsx';
import { ELEMENT_LABELS, getNextElement, MAX_GENERATION_ATTEMPTS } from '../../../../utils/refinementTree/types.js';
import {
  selectOption,
  lockDeepeningChoice,
  canRetryGeneration
} from '../../../../utils/refinementTree/navigation.js';
import { reconstructPICOFromPath } from '../../../../utils/refinementTree/picoReconstruction.js';

export function SingleNodeDisplay({
  session,
  node,
  loading,
  error,
  onAdvance,
  onDeepen,
  onRetry,
  onRestoreBranch,
  onPersist,
  researchCorpus,
  rawIdea,
  studyType,
  therapeuticArea,
  onNoveltyComplete,
  onPhase2Ready,
  onPivot
}) {
  const [citationPaper, setCitationPaper] = useState(null);
  const [deepeningOpen, setDeepeningOpen] = useState(false);
  const [deepeningDraftIndex, setDeepeningDraftIndex] = useState(
    node.deepeningChoice?.subOptionIndex ?? null
  );
  const [historyOpen, setHistoryOpen] = useState(false);

  const locked = Boolean(node.studentChoice?.locked);
  const selectedIndex = node.studentChoice?.optionIndex;
  const nextElement = getNextElement(node.picoElement);
  const canDeepen =
    selectedIndex != null &&
    !locked &&
    node.deepening !== null &&
    (node.deepening !== undefined || canRetryGeneration(node, 'deepening'));

  const attempts = node.generationAttempts?.node ?? 0;
  const atCap = attempts >= MAX_GENERATION_ATTEMPTS;

  const terminalPico = node.isTerminal
    ? reconstructPICOFromPath(session.rootNode, node).pico
    : null;

  useEffect(() => {
    setDeepeningDraftIndex(node.deepeningChoice?.subOptionIndex ?? null);
    setDeepeningOpen(false);
  }, [node.nodeId, node.deepeningChoice?.subOptionIndex]);

  function handleSelectOption(index) {
    if (locked) return;
    selectOption(node, index);
    onPersist?.();
  }

  async function handleDeepen() {
    if (selectedIndex == null) return;
    if (node.deepening === undefined) {
      const result = await onDeepen?.();
      if (result === null) return;
      if (result?.options?.length) {
        setDeepeningDraftIndex(node.deepeningChoice?.subOptionIndex ?? null);
        setDeepeningOpen(true);
      }
      return;
    }
    if (node.deepening?.options?.length) {
      setDeepeningOpen(true);
    }
  }

  function handleDeepeningDone() {
    if (deepeningDraftIndex == null) return;
    lockDeepeningChoice(node, deepeningDraftIndex);
    setDeepeningOpen(false);
    onPersist?.();
  }

  async function handleAdvance() {
    if (selectedIndex == null) return;
    if (node.picoElement === 'O') {
      node.studentChoice = { ...node.studentChoice, locked: true };
      node.isTerminal = true;
      onPersist?.();
      return;
    }
    await onAdvance?.(selectedIndex, node.deepeningChoice?.subOptionIndex ?? null);
  }

  return (
    <div className="w-full max-w-3xl">
      <BreadcrumbPath
        ancestorPath={node.ancestorPath}
        currentElement={node.picoElement}
        currentChoiceLabel={
          locked && selectedIndex != null ? node.options[selectedIndex]?.label : null
        }
        currentDeepeningLabel={
          node.deepeningChoice != null
            ? node.deepening?.options?.[node.deepeningChoice.subOptionIndex]?.label
            : null
        }
      />

      <div className="mb-2 flex items-center justify-between">
        <h2 className="text-[14px] font-medium" style={{ color: 'var(--tnx-text-primary)' }}>
          Refine {ELEMENT_LABELS[node.picoElement]}
        </h2>
        <button
          type="button"
          onClick={() => setHistoryOpen(true)}
          className="rounded px-2 py-1 text-[10px] font-medium"
          style={{ background: 'var(--tnx-neutral-bg)', color: 'var(--tnx-text-secondary)' }}
        >
          ≡ Back
        </button>
      </div>

      {loading ? (
        <div className="flex items-center gap-2 py-8 text-[11px]" style={{ color: 'var(--tnx-text-secondary)' }}>
          <Loader2 size={16} className="animate-spin" />
          Generating mentor guidance…
        </div>
      ) : (
        <>
          <MentorTextPanel
            mentorText={node.mentorText}
            options={node.options}
            onCitationClick={setCitationPaper}
          />

          {!node.isTerminal && (
            <div className="mt-4 space-y-2">
              {node.options.map((opt) => (
                <OptionCard
                  key={opt.index}
                  option={opt}
                  selected={selectedIndex === opt.index}
                  locked={locked}
                  onSelect={handleSelectOption}
                  onCitationClick={setCitationPaper}
                />
              ))}
            </div>
          )}

          {error && (
            <div className="mt-4 rounded border px-3 py-2" style={{ borderColor: 'var(--tnx-warn-text)', background: 'var(--tnx-warn-bg)' }}>
              <p className="text-[11px]" style={{ color: 'var(--tnx-warn-text)' }}>
                {atCap
                  ? 'Generation failed. Check your network and try again. Use ≡ Back to restore a prior branch.'
                  : 'Generation failed. Check your network and try again.'}
              </p>
              {!atCap && (
                <button type="button" onClick={onRetry} className="mt-2 text-[10px] font-medium underline" style={{ color: 'var(--tnx-teal)' }}>
                  Retry
                </button>
              )}
            </div>
          )}

          {!node.isTerminal && (
            <div className="mt-5 flex flex-wrap gap-2">
              {canDeepen && (
                <button
                  type="button"
                  onClick={handleDeepen}
                  disabled={selectedIndex == null}
                  className="rounded px-3 py-1.5 text-[11px] disabled:opacity-50"
                  style={{ background: 'var(--tnx-neutral-bg)', color: 'var(--tnx-text-primary)' }}
                >
                  ↳ Deepen this choice
                </button>
              )}
              <button
                type="button"
                onClick={handleAdvance}
                disabled={selectedIndex == null || loading}
                className="rounded px-4 py-1.5 text-[11px] font-medium disabled:opacity-50"
                style={{ background: 'var(--tnx-blue)', color: 'var(--tnx-blue-text)' }}
              >
                → Advance to {nextElement ? ELEMENT_LABELS[nextElement] : 'Complete'}
              </button>
            </div>
          )}

          {node.isTerminal && terminalPico && (
            <NoveltyCheckPanel
              pico={terminalPico}
              studyType={studyType}
              therapeuticArea={therapeuticArea}
              rawIdea={rawIdea}
              researchCorpus={researchCorpus}
              onNoveltyComplete={onNoveltyComplete}
              onPhase2Ready={onPhase2Ready}
              onPivot={onPivot}
            />
          )}
        </>
      )}

      <CitationModal paper={citationPaper} onClose={() => setCitationPaper(null)} />

      {deepeningOpen && node.deepening && (
        <DeepeningModal
          deepening={node.deepening}
          selectedIndex={deepeningDraftIndex}
          onSelect={setDeepeningDraftIndex}
          onDone={handleDeepeningDone}
          onClose={() => setDeepeningOpen(false)}
        />
      )}

      <VersionHistoryDrawer
        open={historyOpen}
        rootNode={session.rootNode}
        currentNodeId={node.nodeId}
        onRestore={(nodeId) => {
          onRestoreBranch?.(nodeId);
          setHistoryOpen(false);
        }}
        onClose={() => setHistoryOpen(false)}
      />
    </div>
  );
}
