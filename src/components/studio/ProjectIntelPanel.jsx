/**
 * ProjectIntelPanel — right-column studio panel.
 *
 * Section A: DesignSpec confirm (editable + live C18/C20 preview) — shown when awaiting-confirm
 * Section B: Pipeline rail — shown during/after generating
 * Section C: CAG argument tree — shown after cag event
 * Section D: Ledger summary (collapsed) — shown after ledger event
 */

import { useState, useEffect, useRef } from 'react';
import { useApp } from '../../context/AppContext.jsx';
import { runAutoFailGate } from '../../utils/autoFailGate.js';
import StatusBadge from '../shared/StatusBadge.jsx';

const PASS_LABELS = ['Distill', 'Argument', 'Spine', 'Write', 'Verify', 'Refine'];
const AUTO_CONFIRM_SECONDS = 3;

// ---------------------------------------------------------------------------
// AutoConfirmBanner — shown when autopilot is active + awaiting-confirm
// Counts down 3s then auto-confirms. User can cancel to take manual control.
// ---------------------------------------------------------------------------

function AutoConfirmBanner({ onCancel }) {
  const [remaining, setRemaining] = useState(AUTO_CONFIRM_SECONDS);

  useEffect(() => {
    if (remaining <= 0) return;
    const id = setTimeout(() => setRemaining(r => r - 1), 1000);
    return () => clearTimeout(id);
  }, [remaining]);

  return (
    <div className="autopilot-banner">
      <i className="ti ti-player-play autopilot-banner-icon" aria-hidden="true" />
      <span className="autopilot-banner-text">
        Autopilot auto-confirming design spec in <strong>{remaining}s</strong>…
      </span>
      <button className="autopilot-banner-cancel" onClick={onCancel}>
        Cancel auto-confirm
      </button>
    </div>
  );
}

// ---------------------------------------------------------------------------
// SECTION A — DesignSpec confirm
// ---------------------------------------------------------------------------

function DesignSpecConfirm({ spec, onConfirm }) {
  const [edited, setEdited] = useState(() => JSON.parse(JSON.stringify(spec || {})));
  const gate = runAutoFailGate(edited);

  useEffect(() => {
    setEdited(JSON.parse(JSON.stringify(spec || {})));
  }, [spec]);

  function update(path, value) {
    setEdited(prev => {
      const next = JSON.parse(JSON.stringify(prev));
      const parts = path.split('.');
      let cur = next;
      for (let i = 0; i < parts.length - 1; i++) cur = cur[parts[i]];
      cur[parts[parts.length - 1]] = value;
      return next;
    });
  }

  const inclusionStr = (edited.cohortCriteria?.inclusion || []).join('\n');
  const exclusionStr = (edited.cohortCriteria?.exclusion || []).join('\n');
  const confounderStr = (edited.confounders || []).join(', ');
  const censoringStr = (edited.followUp?.censoring || []).join(', ');

  return (
    <div className="intel-section">
      <div className="intel-section-header">
        <i className="ti ti-settings-2" aria-hidden="true" />
        <span>Confirm Study Design</span>
      </div>

      {/* Auto-fail preview */}
      {gate.blockers.length > 0 && (
        <div className="autofail-blockers">
          {gate.blockers.map(b => (
            <div key={b.id} className="autofail-blocker-row">
              <StatusBadge variant="red" icon="ti-x">{b.id}: {b.label}</StatusBadge>
              <span className="autofail-message">{b.message}</span>
              {b.routeTo && <span className="autofail-route">→ {b.routeTo}</span>}
            </div>
          ))}
        </div>
      )}
      {gate.ambers.length > 0 && (
        <div className="autofail-ambers">
          {gate.ambers.map(a => (
            <div key={a.id} className="autofail-amber-row">
              <StatusBadge variant="amber" icon="ti-alert-triangle">{a.id}: {a.label}</StatusBadge>
              <span className="autofail-message">{a.message}</span>
            </div>
          ))}
        </div>
      )}

      <div className="design-spec-grid">
        {/* Index Event */}
        <label className="design-spec-label">Index Event</label>
        <input
          className="form-input design-spec-input"
          value={edited.indexEvent || ''}
          onChange={e => update('indexEvent', e.target.value)}
          placeholder="e.g. First dispensing of metformin"
        />

        {/* Comparator type */}
        <label className="design-spec-label">Comparator Type</label>
        <select
          className="form-input design-spec-input"
          value={edited.comparator?.type || 'active-user'}
          onChange={e => update('comparator.type', e.target.value)}
        >
          <option value="active-user">Active-user (recommended)</option>
          <option value="non-user">Non-user ⚠ C18 fail</option>
          <option value="general-pop">General population ⚠ C18 fail</option>
        </select>

        {/* Comparator definition */}
        <label className="design-spec-label">Comparator Definition</label>
        <input
          className="form-input design-spec-input"
          value={edited.comparator?.definition || ''}
          onChange={e => update('comparator.definition', e.target.value)}
          placeholder="e.g. patients without MDD diagnosis but with a recent healthcare encounter"
        />

        {/* Washout */}
        <label className="design-spec-label">Washout (months)</label>
        <input
          type="number"
          className="form-input design-spec-input"
          value={edited.washoutMonths ?? 6}
          min={0}
          onChange={e => update('washoutMonths', Number(e.target.value))}
        />

        {/* New-user lookback */}
        <label className="design-spec-label">New-user lookback (months)</label>
        <input
          type="number"
          className="form-input design-spec-input"
          value={edited.newUser?.lookbackMonths ?? 12}
          min={1}
          onChange={e => update('newUser.lookbackMonths', Number(e.target.value))}
        />

        {/* Prevalent excluded */}
        <label className="design-spec-label">Exclude prevalent users</label>
        <label className="design-spec-checkbox">
          <input
            type="checkbox"
            checked={edited.newUser?.prevalentExcluded ?? true}
            onChange={e => update('newUser.prevalentExcluded', e.target.checked)}
          />
          <span>Yes (new-user design)</span>
        </label>

        {/* Follow-up starts */}
        <label className="design-spec-label">Follow-up starts at</label>
        <input
          className="form-input design-spec-input"
          value={edited.followUp?.startsAt || ''}
          onChange={e => update('followUp.startsAt', e.target.value)}
          placeholder="e.g. index date"
        />

        {/* Max duration */}
        <label className="design-spec-label">Max follow-up (months)</label>
        <input
          type="number"
          className="form-input design-spec-input"
          value={edited.followUp?.maxDurationMonths ?? 24}
          min={1}
          onChange={e => update('followUp.maxDurationMonths', Number(e.target.value))}
        />

        {/* Censoring */}
        <label className="design-spec-label">Censoring rules (comma-separated)</label>
        <input
          className="form-input design-spec-input"
          value={censoringStr}
          onChange={e => update('followUp.censoring', e.target.value.split(',').map(s => s.trim()).filter(Boolean))}
          placeholder="e.g. discontinuation, death, end of data"
        />

        {/* Analytic approach */}
        <label className="design-spec-label">Analytic approach</label>
        <select
          className="form-input design-spec-input"
          value={edited.analyticApproach || 'ITT'}
          onChange={e => update('analyticApproach', e.target.value)}
        >
          <option value="ITT">Intention-to-treat (ITT)</option>
          <option value="per-protocol">Per-protocol</option>
          <option value="both">Both</option>
        </select>

        {/* Inclusion criteria */}
        <label className="design-spec-label">Inclusion criteria</label>
        <textarea
          className="form-textarea design-spec-textarea"
          rows={3}
          value={inclusionStr}
          onChange={e => update('cohortCriteria.inclusion', e.target.value.split('\n').map(s => s.trim()).filter(Boolean))}
          placeholder="One criterion per line"
        />

        {/* Exclusion criteria */}
        <label className="design-spec-label">Exclusion criteria</label>
        <textarea
          className="form-textarea design-spec-textarea"
          rows={3}
          value={exclusionStr}
          onChange={e => update('cohortCriteria.exclusion', e.target.value.split('\n').map(s => s.trim()).filter(Boolean))}
          placeholder="One criterion per line"
        />

        {/* Confounders */}
        <label className="design-spec-label">Confounders (comma-separated)</label>
        <input
          className="form-input design-spec-input"
          value={confounderStr}
          onChange={e => update('confounders', e.target.value.split(',').map(s => s.trim()).filter(Boolean))}
          placeholder="e.g. age, sex, BMI, comorbidities"
        />

        {/* Adjustment method */}
        <label className="design-spec-label">Adjustment method</label>
        <select
          className="form-input design-spec-input"
          value={edited.adjustmentMethod || 'PSM'}
          onChange={e => update('adjustmentMethod', e.target.value)}
        >
          <option value="PSM">Propensity score matching (PSM)</option>
          <option value="IPTW">Inverse probability of treatment weighting (IPTW)</option>
          <option value="regression">Regression adjustment</option>
        </select>

        {/* IRB */}
        <label className="design-spec-label">IRB determination</label>
        <input
          className="form-input design-spec-input"
          value={edited.irbDetermination || ''}
          onChange={e => update('irbDetermination', e.target.value)}
          placeholder="e.g. DNHSR #30442"
        />

        {/* Feasibility N — read-only */}
        <label className="design-spec-label">Feasibility N</label>
        <span className="design-spec-readonly">External — not estimated</span>
      </div>

      <div className="design-spec-actions">
        <button
          className="btn-primary"
          disabled={!gate.pass}
          onClick={() => onConfirm({ ...edited, confirmed: true })}
        >
          <i className="ti ti-check" aria-hidden="true" />
          Confirm &amp; Generate
        </button>
        {!gate.pass && (
          <span className="autofail-hint">Fix {gate.blockers.map(b => b.id).join(', ')} to enable generation</span>
        )}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// SECTION B — Pipeline rail
// ---------------------------------------------------------------------------

function PipelineRail({ activePass, sections }) {
  const doneCount = Object.keys(sections || {}).length;

  return (
    <div className="intel-section">
      <div className="intel-section-header">
        <i className="ti ti-activity" aria-hidden="true" />
        <span>Pipeline</span>
      </div>
      <div className="pipeline-rail">
        {PASS_LABELS.map((label, i) => {
          const isDone = i < activePass || (activePass === -1 && doneCount > 0);
          const isActive = i === activePass;
          return (
            <div
              key={i}
              className={`pass-chip ${isActive ? 'pass-chip--active' : ''} ${isDone ? 'pass-chip--done' : ''}`}
            >
              {isDone ? (
                <i className="ti ti-check pass-chip-icon" aria-hidden="true" />
              ) : isActive ? (
                <span className="pass-chip-pulse" aria-hidden="true" />
              ) : (
                <span className="pass-chip-num">{i}</span>
              )}
              <span className="pass-chip-label">{label}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// SECTION C — CAG argument tree
// ---------------------------------------------------------------------------

function CagNode({ label, node, refineEdits }) {
  const [open, setOpen] = useState(true);
  if (!node) return null;

  const edits = (refineEdits || []).filter(e => e.section && label &&
    e.section.toLowerCase().includes(label.toLowerCase()));

  return (
    <div className="cag-node">
      <button
        className={`cag-node-header ${open ? 'cag-node-header--open' : ''}`}
        onClick={() => setOpen(o => !o)}
        aria-expanded={open}
      >
        <i className={`ti ${open ? 'ti-chevron-down' : 'ti-chevron-right'}`} aria-hidden="true" />
        <span className="cag-node-label">{label}</span>
        {(node.evidence || []).map(id => (
          <span key={id} className="evidence-chip">{id}</span>
        ))}
      </button>
      {open && (
        <div className="cag-node-body">
          <p className="cag-claim">{node.claim || [node.P, node.I, node.C, node.O].filter(Boolean).join(' • ')}</p>
          {edits.map((e, i) => (
            <div key={i} className="cag-refine-note">
              <i className="ti ti-edit-circle" aria-hidden="true" />
              <span>Refined ({e.criterion}): {e.change}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function CagTree({ cag, refineEdits }) {
  if (!cag) return null;

  const nodes = [
    { label: 'Disease Burden', node: cag.burden },
    { label: 'Evidence Gap', node: cag.gap },
    { label: 'PICO Rationale', node: cag.picoRationale },
    { label: 'Design Justification', node: cag.designJustification },
    { label: 'Impact', node: cag.impact },
    { label: 'Intellectual Merit', node: cag.intellectualMerit }
  ].filter(n => n.node);

  return (
    <div className="intel-section">
      <div className="intel-section-header">
        <i className="ti ti-sitemap" aria-hidden="true" />
        <span>Argument Structure</span>
      </div>
      <div className="cag-tree">
        {nodes.map((n, i) => (
          <div key={n.label} className="cag-tree-row">
            {i > 0 && <div className="cag-tree-connector" aria-hidden="true" />}
            <CagNode label={n.label} node={n.node} refineEdits={refineEdits} />
          </div>
        ))}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// SECTION D — Ledger summary
// ---------------------------------------------------------------------------

function LedgerSummary({ ledger }) {
  const [open, setOpen] = useState(false);
  if (!ledger?.length) return null;

  const highRelevance = ledger.filter(e => e.relevance === 'high').slice(0, 5);

  return (
    <div className="intel-section">
      <button
        className={`intel-section-header intel-section-header--toggle ${open ? 'intel-section-header--open' : ''}`}
        onClick={() => setOpen(o => !o)}
        aria-expanded={open}
      >
        <i className="ti ti-books" aria-hidden="true" />
        <span>Evidence Ledger ({ledger.length} papers)</span>
        <i className={`ti ${open ? 'ti-chevron-up' : 'ti-chevron-down'} ml-auto`} aria-hidden="true" />
      </button>
      {open && (
        <div className="ledger-chips">
          {highRelevance.map(e => (
            <a
              key={e.id}
              href={e.url}
              target="_blank"
              rel="noopener noreferrer"
              className="ledger-chip"
              title={e.keyFinding}
            >
              <span className="ledger-chip-id">{e.id}</span>
              <span className="ledger-chip-title">{String(e.title || '').slice(0, 40)}{e.title?.length > 40 ? '…' : ''}</span>
            </a>
          ))}
          {ledger.length > 5 && (
            <span className="pill-tag">+{ledger.length - 5} more</span>
          )}
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// ROOT PANEL
// ---------------------------------------------------------------------------

export default function ProjectIntelPanel({ onConfirm, refineEdits }) {
  const { state, dispatch } = useApp();
  const { pipeline } = state;

  const isAwaitingConfirm = pipeline.status === 'awaiting-confirm';
  const isGenerating = pipeline.status === 'generating';
  const isDone = pipeline.status === 'done';
  const showRail = isGenerating || isDone;
  const showCag = Boolean(pipeline.cag);
  const showLedger = Boolean(pipeline.ledger?.length);

  const autopilotActive = state.autopilot?.active && !state.autopilot?.paused;
  const autopilotPhase = state.autopilot?.phase;
  const isIntelPhase = autopilotActive && autopilotPhase === 'studio-intel';
  const showAutopilotBanner = autopilotActive && isAwaitingConfirm && autopilotPhase === 'studio-generate';

  function handleCancelAutoConfirm() {
    dispatch({ type: 'SET_AUTOPILOT', payload: { paused: true } });
  }

  if (pipeline.status === 'idle' || pipeline.status === 'preparing') {
    return (
      <div className="project-intel-panel project-intel-panel--loading">
        <div className="intel-section-header">
          <i className="ti ti-brain" aria-hidden="true" />
          <span>Project Intelligence</span>
        </div>
        {pipeline.status === 'preparing' && (
          <div className="intel-preparing">
            <span className="pass-chip-pulse" aria-hidden="true" />
            <span>Preparing study design…</span>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="project-intel-panel">
      <div className="intel-panel-header">
        <i className="ti ti-brain" aria-hidden="true" />
        <span className="intel-panel-title">Project Intelligence</span>
        {isDone && <StatusBadge variant="green" icon="ti-check">Complete</StatusBadge>}
        {pipeline.status === 'error' && <StatusBadge variant="red" icon="ti-x">Error</StatusBadge>}
      </div>

      {/* Autopilot: anchor-paper reasoning in progress */}
      {isIntelPhase && (
        <div className="autopilot-banner autopilot-banner--intel">
          <span className="pass-chip-pulse autopilot-banner-icon" aria-hidden="true" />
          <span className="autopilot-banner-text">
            Autopilot reasoning over anchor papers to fill design spec…
          </span>
          <button className="autopilot-banner-cancel" onClick={handleCancelAutoConfirm}>
            Pause
          </button>
        </div>
      )}

      {/* Autopilot: auto-confirm countdown */}
      {showAutopilotBanner && (
        <AutoConfirmBanner onCancel={handleCancelAutoConfirm} />
      )}

      {isAwaitingConfirm && pipeline.proposedDesignSpec && (
        <DesignSpecConfirm
          spec={pipeline.proposedDesignSpec}
          onConfirm={onConfirm}
        />
      )}

      {showRail && (
        <PipelineRail
          activePass={pipeline.activePass}
          sections={pipeline.sections}
        />
      )}

      {showCag && (
        <CagTree cag={pipeline.cag} refineEdits={refineEdits} />
      )}

      {showLedger && (
        <LedgerSummary ledger={pipeline.ledger} />
      )}
    </div>
  );
}
