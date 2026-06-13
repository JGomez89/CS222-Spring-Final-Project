# TriNetX Research Proposal Generator — Current Status

**Last updated:** 2026-06-11
**Status:** Production-ready for course use

---

## Implemented and Wired

| Agent | Purpose | API Route | File |
|-------|---------|-----------|------|
| A1 | PICO extraction | `POST /api/idea/extract` | `server/agents/ideaAgent.js` |
| A1.5 | Keyword extraction | `POST /api/keywords/extract` | `server/agents/keywordExtractor.js` |
| A3 | Novelty research (PubMed) | `POST /api/novelty/research` + `/stream` | `server/agents/noveltyAgent.js` |
| A3 | Novelty synthesis (gap + keywordAnalysis) | `POST /api/novelty/synthesize` + `/stream` | `server/agents/noveltyAgent.js` |
| A7 | Proposal generation | `POST /api/proposal/generate` | `server/agents/proposalAgent.js` |
| A6 | Rubric grading (with keywords) | `POST /api/rubric/grade` | `server/agents/rubricAgent.js` |
| A8 | Revision planning (severity-sorted) | `POST /api/revision/plan` | `server/agents/revisionAgent.js` |
| A9 | Span rewriting | `POST /api/revision/apply` | `server/agents/revisionAgent.js` |
| — | CoreSC sentence classification | Internal to A6 | `server/agents/corescAgent.js` |
| — | Phase 4 TriNetX guide | Static UI, no API | `src/screens/TriNetXGuideScreen.jsx` |

---

## Designed but Not Built

| Agent | Purpose | Notes |
|-------|---------|-------|
| A2 Historian | Domain narrative enrichment | `AppState.domainNarrative` field exists; `noveltyAgent.js` and `rubricAgent.js` accept it; always `null` today. Build `server/agents/historianAgent.js` + `POST /api/history/fetch` when needed. |
| A10 Regression checker | Partial re-grade optimization | Archived as `_checkRegression_archived()` in `revisionAgent.js`. Full `gradeProposal()` is called instead — sufficient for current use. |

---

## Key AppState Fields

| Field | Shape | Notes |
|-------|-------|-------|
| `keywords` | `{ clinical[], methodological[], mechanistic[], userGenerated[] }` | Set by A1.5; passed to A3, A7, A6 |
| `domainNarrative` | `null \| { arcOfProgress, establishedFindings, recentShifts, openFrontier }` | Always null until A2 is built |
| `novelty` | `{ gapStatement, saturationFlag, keywordAnalysis, status, ... }` | Set by A3 synthesis |
| `gradeResult` | `{ advancement, universalCore, tteModule, severityBreakdown, autoFails, ... }` | Set by A6 |

---

## Advancement Gate

`gradeResult.advancement = true` when **all** of:
- `universalCore.passCount >= 14` (out of 16 universal criteria)
- `tteModule.passCount >= 8` (out of 10 TTE criteria)
- `autoFails.length === 0`

Phase 4 TriNetX Guide and Markdown export are locked behind this gate in `ExportButton.jsx`.

---

## Verification Checklist (7 Checkpoints)

Run with `npm run dev` (API `:8787`, UI `:5174`). Use a GLP-1 vs DPP-4 / T2DM / MACE idea for a fast test.

| # | Checkpoint | Trigger | Pass criteria |
|---|------------|---------|---------------|
| 1 | **PICO (A1)** | Click "Extract PICO" | `PicoFields` populated with P, I, C, O |
| 2 | **Keywords (A1.5)** | Auto after PICO | `KeywordPanel` shows clinical / methodological / mechanistic categories; editable |
| 3 | **Novelty (A3)** | Click "Validate PICO" | Streaming logs appear; gap statement + PMIDs render; `keywordAnalysis` includes `clinicalKeywordsFound` |
| 4 | **Proposal (A7)** | Enter Proposal Studio | Draft auto-generates; keywords appear in Background and Methods (not title-only) |
| 5 | **Grade (A6)** | Auto after proposal | `RubricPane` shows `severityBreakdown` with blocking / critical / improvable counts |
| 6 | **Revise (A8+A9)** | "Plan Revisions" → "Accept" | Spans sorted blocking-first; apply rewrites span, triggers re-grade; max 3 iterations |
| 7 | **Phase 4** | TriNetX Guide button | Enabled only when `gradeResult.advancement === true`; guide shows keyword → coding table |

**If a checkpoint fails:** trace UI handler → `src/utils/api.js` → `server/index.js` → agent file → `src/context/AppContext.jsx`.

---

## Session Notes

**Session 1 (2026-06-11):** All 7 checkpoints verified via live API calls.
- A1: PICO extracted correctly from free-text idea
- A1.5: Keywords returned across all 3 categories
- A3: PubMed research returned 60 filtered papers; synthesis returned gap + keywordAnalysis
- A7: Proposal generated (13–14K chars); keywords woven through Background + Methods
- A6: Rubric grade returned severityBreakdown `{blocking, critical, improvable}`; no parse errors
- A8: Revision plan returned 4 spans sorted blocking-first
- A9: Accept applied; new proposal text 149 chars longer
- Phase 4: Gate logic confirmed in `ExportButton.jsx`

**Session 2 (2026-06-11):** Dead-code cleanup completed.
- Deleted `server/panel/adaptRubric.js` (unused wrapper around `gradeProposal`)
- Archived `checkRegression` → `_checkRegression_archived` in `revisionAgent.js`
- Added ARCHIVED comment to `checkNovelty()` in `noveltyAgent.js`
- Moved `rubricAgent.js.corrected`, root `rubricCriteria.js`, `server/legacy/` files to `docs/archive/`
- Removed `POST /api/coresc/classify` route (CoreSC runs internally via `gradeProposal`)
- Created `STATUS.md` (this file) and updated `README.md`
