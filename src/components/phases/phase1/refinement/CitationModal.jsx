import { createPortal } from 'react-dom';
import { X } from 'lucide-react';

export function CitationModal({ paper, onClose }) {
  if (!paper) return null;

  const pmid = paper.pmid || paper.id;
  const pubmedUrl = pmid ? `https://pubmed.ncbi.nlm.nih.gov/${pmid}/` : null;

  return createPortal(
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center p-4"
      style={{ background: 'rgba(0,0,0,0.45)' }}
      onClick={onClose}
      role="presentation"
    >
      <div
        className="w-full max-w-lg rounded border p-4 shadow-lg"
        style={{ borderColor: 'var(--tnx-border)', background: 'var(--tnx-surface)' }}
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="citation-modal-title"
      >
        <div className="flex items-start justify-between gap-3">
          <h4 id="citation-modal-title" className="text-[13px] font-medium pr-6">
            {paper.title || 'Citation'}
          </h4>
          <button type="button" onClick={onClose} className="shrink-0 rounded p-1" aria-label="Close">
            <X size={14} />
          </button>
        </div>
        <p className="mt-2 text-[11px]" style={{ color: 'var(--tnx-text-secondary)' }}>
          {paper.authors} ({paper.year})
        </p>
        {paper.keyFinding && (
          <p className="mt-3 text-[11px] leading-relaxed" style={{ color: 'var(--tnx-text-primary)' }}>
            <span className="font-medium">Key finding: </span>
            {paper.keyFinding}
          </p>
        )}
        {pubmedUrl && (
          <a
            href={pubmedUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-4 inline-block text-[11px] font-medium"
            style={{ color: 'var(--tnx-teal)' }}
          >
            View on PubMed →
          </a>
        )}
        <div className="mt-4 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="rounded px-3 py-1.5 text-[11px] font-medium"
            style={{ background: 'var(--tnx-blue)', color: 'var(--tnx-blue-text)' }}
          >
            Close
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
