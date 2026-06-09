import { Loader2, RefreshCw } from 'lucide-react';

export function ActionRow({
  onRegenerate,
  onPreview,
  allPinned,
  loading,
  previewing
}) {
  if (allPinned) return null;

  return (
    <div className="mt-2 flex gap-1.5">
      <button
        type="button"
        onClick={onRegenerate}
        disabled={loading || previewing}
        aria-disabled={allPinned}
        className="inline-flex flex-[2] items-center justify-center gap-1.5 rounded border px-2 py-2 text-[10px] font-medium disabled:cursor-not-allowed disabled:opacity-50"
        style={{
          borderColor: 'var(--tnx-border)',
          background: 'var(--tnx-surface)',
          color: 'var(--tnx-text-secondary)'
        }}
      >
        {loading ? <Loader2 size={11} className="animate-spin" /> : <RefreshCw size={11} />}
        Regenerate
      </button>
      <button
        type="button"
        onClick={onPreview}
        disabled={loading || previewing}
        className="inline-flex flex-[3] items-center justify-center gap-1.5 rounded px-2 py-2 text-[10px] font-medium disabled:cursor-not-allowed disabled:opacity-50"
        style={{
          background: 'var(--tnx-yellow)',
          color: 'var(--tnx-yellow-text)',
          border: '1px solid var(--tnx-yellow)'
        }}
      >
        {previewing ? <Loader2 size={11} className="animate-spin" /> : null}
        Preview pivot →
      </button>
    </div>
  );
}
