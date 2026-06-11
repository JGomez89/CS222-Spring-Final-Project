import { CheckRow } from './CheckRow.jsx';
import { SpecificityDimensionList } from './SpecificityDimensionList.jsx';
import { TemporalSpecificityRow } from './TemporalSpecificityRow.jsx';
import { isResearchStale } from '../../utils/noveltyInvalidation.js';

function deriveNoveltyDisplayConfidence(novelty, researchCorpus) {
  if (!novelty) return null;
  if (novelty.confidence === 'stale') return 'stale';
  if (novelty.retrieval?.status === 'llm_fallback') return 'stale';
  if (!researchCorpus?.pmids?.length) return 'stale';
  if (isResearchStale(researchCorpus.retrievedAt)) return 'stale';
  return 'live';
}

export function FeasibilityLayers({ feasibility, trinetxPatientN, onPatientNChange }) {
  const layers = feasibility?.layers || {};
  const code = layers.codeValidity;
  const rarity = layers.rarityEstimate;
  const trinetx = layers.trinetxPrompt;

  return (
    <div className="space-y-2">
      {code && (
        <div>
          <p className="font-medium">Code validity — {code.status?.toUpperCase()}</p>
          <p style={{ color: 'var(--tnx-text-secondary)' }}>{code.outcomeLabel}</p>
          {code.codeableAs && <p>Codeable as: {code.codeableAs}</p>}
          {code.issue && <p style={{ color: 'var(--tnx-danger-text)' }}>{code.issue}</p>}
        </div>
      )}
      {rarity && (
        <div>
          <p className="font-medium">Rarity — {rarity.estimatedFrequency} ({rarity.status})</p>
          <p style={{ color: 'var(--tnx-text-secondary)' }}>{rarity.rationale}</p>
          <p className="italic">{rarity.confidenceLabel}</p>
        </div>
      )}
      {trinetx && (
        <div>
          <p className="font-medium">TriNetX query — {trinetx.status}</p>
          <p style={{ color: 'var(--tnx-text-secondary)' }}>{trinetx.queryGuidance}</p>
          <label className="mt-2 block">
            Patient N (manual entry):
            <input
              type="number"
              min="0"
              value={trinetxPatientN ?? ''}
              onChange={(e) => onPatientNChange(Number(e.target.value))}
              className="mt-1 w-full rounded border px-2 py-1"
              style={{ borderColor: 'var(--tnx-border)' }}
              placeholder="Enter N from TriNetX"
            />
          </label>
          {trinetx.nSufficiencyVerdict && (
            <p className="mt-1">Verdict: {trinetx.nSufficiencyVerdict}</p>
          )}
        </div>
      )}
    </div>
  );
}

export function SanityChecksSection({
  checks,
  checksRunning,
  activePhase,
  trinetxPatientN,
  onPatientNChange,
  researchCorpus = null
}) {
  const coherency = checks.coherency;
  const specificity = checks.specificity;
  const novelty = checks.novelty;
  const feasibility = checks.feasibility;
  const designReadiness = checks.designReadiness;
  const temporalSpecificity = checks.temporalSpecificity;
  const rubric = checks.rubric;
  const noveltyConfidence = deriveNoveltyDisplayConfidence(novelty, researchCorpus);

  return (
    <section className="px-3 py-3 space-y-2">
      <h3 className="text-[10px] font-semibold uppercase tracking-wide" style={{ color: 'var(--tnx-text-muted)' }}>
        Sanity Checks
      </h3>

      <CheckRow id="coherency" label="Coherency" status={coherency?.status} running={checksRunning?.fast}>
        {(coherency?.criteria || []).map((c) => (
          <div key={c.id} className="mb-1.5">
            <span className="font-medium">{c.label}</span> — {c.status}
            {c.issue && <p style={{ color: 'var(--tnx-warn-text)' }}>{c.issue}</p>}
            {c.fix && <p style={{ color: 'var(--tnx-text-secondary)' }}>Fix: {c.fix}</p>}
          </div>
        ))}
      </CheckRow>

      <CheckRow id="specificity" label="Specificity" status={specificity?.status} running={checksRunning?.fast}>
        <SpecificityDimensionList dimensions={specificity?.dimensions} />
      </CheckRow>

      <CheckRow id="novelty" label="Novelty" status={novelty?.status} running={checksRunning?.slow}>
        {novelty && (
          <>
            {noveltyConfidence === 'stale' && (
              <p className="mb-2" style={{ color: 'var(--tnx-warn-text)' }}>
                {novelty.confidence === 'stale'
                  ? 'Novelty estimated from training data — re-run novelty agent in Phase 1 before advancing.'
                  : 'Literature search is stale or missing — re-run Search prior work in Phase 1 before advancing.'}
              </p>
            )}
            {noveltyConfidence === 'live' && researchCorpus?.retrievedAt && (
              <p className="mb-2 text-[10px]" style={{ color: 'var(--tnx-text-muted)' }}>
                PubMed search: {new Date(researchCorpus.retrievedAt).toLocaleString()}
              </p>
            )}
            {novelty.retrieval?.status === 'llm_fallback' && (
              <p className="mb-2" style={{ color: 'var(--tnx-warn-text)' }}>
                Live PubMed retrieval unavailable — citations are AI-generated and unverified.
              </p>
            )}
            <p>{novelty.papersFound} closely matching papers</p>
            <p style={{ color: 'var(--tnx-text-secondary)' }}>{novelty.gapStatement}</p>
            {(novelty.closestMatches || []).map((m, i) => (
              <p key={i} className="mt-1">{m.title} ({m.year})</p>
            ))}
          </>
        )}
      </CheckRow>

      <CheckRow id="feasibility" label="Feasibility" status={feasibility?.status} running={checksRunning?.fast}>
        <FeasibilityLayers
          feasibility={feasibility}
          trinetxPatientN={trinetxPatientN}
          onPatientNChange={onPatientNChange}
        />
      </CheckRow>

      {activePhase >= 2 && (
        <CheckRow id="design-readiness" label="Design Readiness" status={designReadiness?.status}>
          {designReadiness?.elements && (
            <ul className="list-inside list-disc space-y-0.5">
              {Object.entries(designReadiness.elements).map(([key, ok]) => (
                <li key={key} style={{ color: ok ? 'var(--tnx-success-text)' : 'var(--tnx-text-muted)' }}>
                  {key}: {ok ? '✓' : '○'}
                </li>
              ))}
            </ul>
          )}
          <TemporalSpecificityRow check={temporalSpecificity} />
        </CheckRow>
      )}

      {activePhase >= 3 && (
        <CheckRow id="rubric" label="Rubric" status={rubric?.status}>
          {rubric?.autoFails?.length > 0 && (
            <p style={{ color: 'var(--tnx-danger-text)' }}>
              Auto-fails: {rubric.autoFails.join(', ')}
            </p>
          )}
          {(rubric?.criteria || [])
            .filter((c) => c.status !== 'pass')
            .slice(0, 3)
            .map((c) => (
              <p key={c.id} className="mt-1">{c.revisionInstruction}</p>
            ))}
        </CheckRow>
      )}
    </section>
  );
}
