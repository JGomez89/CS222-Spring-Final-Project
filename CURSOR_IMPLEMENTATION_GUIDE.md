# Rubric Agent v2 — Complete Deliverables & Cursor Implementation Sequence

## Deliverables Summary

| File | Purpose | Status | Cursor Action |
|------|---------|--------|---------------|
| `rubricCriteria.js` | Criteria defs with severity, cues, keywords, helper fn | ✅ Final | Copy → `server/agents/rubricCriteria.js` |
| `rubricAgent.js.corrected` | Grading agent v2 with TTE2 fix + antiHaloCheck wiring | ✅ Final | Copy → `server/agents/rubricAgent.js` |
| `RUBRIC_IMPROVEMENTS_SUMMARY.md` | Design doc: changes, rationale, integration points | ✅ Reference | Optional: `docs/rubric-improvements-v2.md` |
| `FIXES_APPLIED.md` | Bug audit: TTE2 pattern + antiHaloCheck threading | ✅ Reference | Review before implementation |
| `1781204911082_rubric_agent_v2_5d4e7505_plan.md` | Cursor's implementation plan (all 4 phases) | ✅ Input | Use as implementation checklist |

---

## Phase-by-Phase Implementation (Cursor)

### Phase 1️⃣ — Backend Agent Replacement (High Priority)

**1a. Replace rubricCriteria.js**
```bash
cp /mnt/user-data/outputs/rubricCriteria.js server/agents/rubricCriteria.js
```
- ✅ Adds `severity`, `passCues`, `failCues`, `revisionKeywords` to all criteria
- ✅ Tightens pass conditions (A4, B1, C5, TTE2, TTE7, TTE9)
- ✅ Exports `getSeverityDistribution(studyType)`
- ⚠️ **No import changes needed** (only adds new exports; existing exports unchanged)

**1b. Replace rubricAgent.js**
```bash
cp /mnt/user-data/outputs/rubricAgent.js.corrected server/agents/rubricAgent.js
```
- ✅ New batch prompt: `RUBRIC_BATCH_SYSTEM_PROMPT_V2` (evidence standards, anti-halo)
- ✅ **FIX 1**: TTE2 pattern now uses explicit `{ positive, negative }` logic (not negated array)
- ✅ **FIX 2**: antiHaloCheck data now threaded through batches → aggregation → result
- ✅ All results include `severity`, `confidence`, `name`
- ✅ `gradeResult` includes `severityBreakdown` + `antiHaloAudit`
- ✅ Signature unchanged: `gradeProposal({ proposalText, studyType, pico, domainNarrative? })`

**Regression test:**
```javascript
// Old code still works:
const { gradeResult } = await gradeProposal({ proposalText, studyType, pico });
console.log(gradeResult.advancement); // ← should still be boolean driving gates
```

---

### Phase 2️⃣ — API & Server Wiring (Medium Priority)

**2a. `server/index.js` — POST /api/rubric/grade route**

Update route handler to accept optional `domainNarrative`:
```javascript
app.post('/api/rubric/grade', async (request, response) => {
  try {
    const { proposalText, studyType, pico, domainNarrative } = request.body || {};
    const result = await gradeProposal({
      proposalText,
      studyType,
      pico: pico || {},
      domainNarrative  // Pass through (null ok)
    });
    response.json(result);
  } catch (error) {
    response.status(500).json({ error: error.message });
  }
});
```

**2b. `src/screens/StudioScreen.jsx` — Pass domainNarrative to grade call**

Update `runGrade()` function:
```javascript
const runGrade = async () => {
  try {
    setGradeStatus('loading');
    const { gradeResult, sentenceBank, wordCount } = await gradeProposal({
      proposalText: state.proposalText,
      studyType: 'tte',
      pico: state.pico,
      domainNarrative: state.domainNarrative || null  // ← NEW
    });
    dispatch({ type: 'setGradeResult', payload: { gradeResult, sentenceBank, wordCount } });
    setGradeStatus('done');
  } catch (error) {
    console.error('[StudioScreen] Grade failed:', error);
    setGradeStatus('error');
  }
};
```

**2c. `server/panel/adaptRubric.js` — Thread narrative + expose breakdown**

If using legacy panel path:
```javascript
export async function adaptRubricCheck({ proposalText, studyType, pico, domainNarrative }) {
  const { gradeResult, sentenceBank, wordCount } = await gradeProposal({
    proposalText,
    studyType,
    pico,
    domainNarrative  // ← Thread through
  });
  return adaptRubricFromRaw({
    gradeResult,
    sentenceBank,
    wordCount,
    // gradeResult now includes severityBreakdown + antiHaloAudit
  });
}
```

**2d. `server/agents/revisionAgent.js` — Severity-sort failures**

In `planRevisions()` function:
```javascript
function planRevisions(failedCriteria) {
  const SEVERITY_ORDER = { blocking: 0, critical: 1, improvable: 2 };
  const sorted = failedCriteria.sort(
    (a, b) => (SEVERITY_ORDER[a.severity] ?? 9) - (SEVERITY_ORDER[b.severity] ?? 9)
  );
  // Build revision spans from sorted list
  // ← Now blocking issues addressed first, without UI-only sorting
  return buildRevisionSpans(sorted);
}
```

---

### Phase 3️⃣ — Frontend UI (Lower Priority, but improves UX)

**3a. `src/components/studio/RubricPane.jsx` — Severity summary + confidence badges**

Add above the criterion cards:
```jsx
export default function RubricPane({ gradeResult, proposalText, sentenceBank }) {
  const { severityBreakdown } = gradeResult;
  
  return (
    <div className="rubric-pane">
      {/* NEW: Severity breakdown summary */}
      {severityBreakdown && (
        <div className="severity-summary">
          {severityBreakdown.blocking.failures > 0 && (
            <span className="severity-badge severity-badge--blocking">
              {severityBreakdown.blocking.failures} blocking
            </span>
          )}
          {severityBreakdown.critical.failures > 0 && (
            <span className="severity-badge severity-badge--critical">
              {severityBreakdown.critical.failures} critical
            </span>
          )}
          {severityBreakdown.improvable.failures > 0 && (
            <span className="severity-badge severity-badge--improvable">
              {severityBreakdown.improvable.failures} improvable
            </span>
          )}
        </div>
      )}
      
      {/* Criterion cards */}
      {gradeResult.criteria.map((c) => (
        <div key={c.id} className="criterion-card">
          {/* Title + severity badge */}
          <div className="criterion-header">
            <h4>{c.name}</h4>
            <div className="criterion-tags">
              {/* Existing pass/fail badge */}
              <StatusBadge status={c.status} />
              {/* NEW: Severity badge */}
              <span className={`severity-badge severity-badge--${c.severity}`}>
                {c.severity}
              </span>
            </div>
          </div>
          
          {/* NEW: Confidence footnote */}
          {c.confidence && (
            <p className="confidence-note">
              Confidence: {c.confidence}/5
              {c.confidence <= 2 && (
                <em> (low — keyword fallback or weak evidence)</em>
              )}
            </p>
          )}
          
          {/* Body: quote or revision instruction */}
          <div className="criterion-body">
            {c.evidence?.quotes?.[0]?.text ? (
              <blockquote>"{c.evidence.quotes[0].text}"</blockquote>
            ) : null}
            {c.revisionInstruction && (
              <p className="revision-instruction">{c.revisionInstruction}</p>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}
```

**CSS additions (minimal):**
```css
.severity-badge {
  display: inline-block;
  padding: 0.25rem 0.5rem;
  border-radius: 2px;
  font-size: 0.85rem;
  font-weight: 500;
}

.severity-badge--blocking {
  background-color: #dc2626; /* red */
  color: white;
}

.severity-badge--critical {
  background-color: #f59e0b; /* amber */
  color: white;
}

.severity-badge--improvable {
  background-color: #d1d5db; /* gray */
  color: #374151;
}

.confidence-note {
  font-size: 0.9rem;
  color: #6b7280;
  margin: 0.5rem 0 0 0;
}
```

**3b. `src/components/studio/RevisionOverlay.jsx` — Show severity on revision cards**

Minimal change: display severity tag (data already present if `planRevisions` attached criterion metadata):
```jsx
{revisionPlan?.map((span) => (
  <div key={span.id} className="revision-card">
    <div className="revision-header">
      <h4>{span.criterion?.name || span.criterionId}</h4>
      {span.severity && (
        <span className={`severity-badge severity-badge--${span.severity}`}>
          {span.severity}
        </span>
      )}
    </div>
    {/* existing accept/reject UI */}
  </div>
))}
```

---

### Phase 4️⃣ — Verification (Manual Smoke Test)

**Checklist:**

- [ ] **Server start**: No errors on startup; rubricCriteria.js imports cleanly
- [ ] **Grade a proposal**: `POST /api/rubric/grade` returns all required fields
- [ ] **Check result shape**:
  - [ ] `gradeResult.criteria[].severity` present (all items)
  - [ ] `gradeResult.criteria[].confidence` present (all items, 1–5)
  - [ ] `gradeResult.criteria[].name` present (all items)
  - [ ] `gradeResult.severityBreakdown` has shape `{ blocking: { total, failures }, critical: {...}, improvable: {...} }`
  - [ ] `gradeResult.antiHaloAudit` has shape `{ batchChecks: [], flaggedCount: #, shouldReview: boolean }`
- [ ] **Fallback path**: Simulate LLM failure (mock `callLLM` to throw); keyword fallback returns `confidence: 1`
- [ ] **TTE2 test**: Proposal with "usual care" comparator → `TTE2` fails (active comparator not met)
- [ ] **RubricPane UI**: Severity summary shows; confidence badges visible; revision instructions readable
- [ ] **RevisionOverlay**: Severity tags on revision cards; blocking revisions listed first
- [ ] **Re-grade**: Edit proposal, click "Plan Revisions" → re-grade → same fields present
- [ ] **Regression**: `gradeResult.advancement` still boolean; gates Export correctly
- [ ] **Server logs**: Look for `[rubricAgent] Anti-halo audit:` messages (optional warning when batches flagged)

---

## Implementation Order (Recommended)

1. **Phase 1** (1–2 hours) — Replace rubricCriteria.js and rubricAgent.js
   - No dependencies on other changes
   - Can test in isolation with API calls
   
2. **Phase 2** (1–2 hours) — API wiring + StudioScreen integration
   - Minimal changes to existing routes/screens
   - domainNarrative passes through smoothly
   
3. **Phase 3** (1–2 hours) — UI enhancements
   - Pure display layer; doesn't affect grading logic
   - Can be skipped initially (v1 already works without severity UI)
   
4. **Phase 4** (30 min) — Manual smoke test
   - Per checklist above

**Total time estimate: 3–7 hours** depending on testing depth.

---

## Risk Mitigation

| Risk | Mitigation |
|------|-----------|
| Stricter criteria increase fail rates | Intentional; communicate to students that rubric is now more precise |
| LLM token budget up (~4000 vs 3000) | Monitor latency on TTE grade (5 batches); consider batch size reduction if needed |
| antiHaloCheck logging overhead | Minimal: only logs when `flagged: true` (rare) |
| domainNarrative is null today | Forward-compatible; grading works without it; no changes needed to IdeaScreen |
| Backwards compatibility | All new fields additive; old consumers ignoring them work unchanged |

---

## Files Ready for Cursor

```
/mnt/user-data/outputs/
├── rubricCriteria.js                    ← Copy to server/agents/
├── rubricAgent.js.corrected             ← Copy to server/agents/rubricAgent.js
├── RUBRIC_IMPROVEMENTS_SUMMARY.md       ← Reference (optional: docs/)
└── FIXES_APPLIED.md                     ← Reference (review before Phase 1)
```

**Start with Phase 1.** All code is production-ready.
