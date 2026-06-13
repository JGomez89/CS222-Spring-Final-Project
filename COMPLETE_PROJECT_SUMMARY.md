# Complete Project Summary — Rubric v2 + Keyword System

**Status:** Fully specced, Cursor-ready (9–10 sessions, ~15 hours total)

---

## Deliverables Overview

### **A. Rubric v2 (3 files + 2 guides)**

| File | Purpose | Status |
|------|---------|--------|
| `rubricCriteria.js` | Severity-aware, domain-grounded criteria (26 total: 16 universal + 10 TTE) | ✅ Ready |
| `rubricAgent.js.corrected` | Grading agent with evidence-anchored prompt + antiHaloCheck audit | ✅ Ready (2 bugs fixed) |
| `RUBRIC_IMPROVEMENTS_SUMMARY.md` | Design rationale & backwards compatibility | ✅ Reference |
| `FIXES_APPLIED.md` | Bug audit: TTE2 pattern + antiHaloCheck wiring | ✅ Reference |
| `CURSOR_IMPLEMENTATION_GUIDE.md` | Phase-by-phase backend + UI + test checklist | ✅ Implementation guide |

**Time estimate:** 5–7 hours (4 sessions)

---

### **B. Keyword System (2 files)**

| File | Purpose | Status |
|------|---------|--------|
| `KEYWORD_SYSTEM_ARCHITECTURE.md` | A1.5 agent spec, AppState model, Phase 1/2/4 flows, components | ✅ Ready |
| `KEYWORD_INTEGRATION_TIMELINE.md` | Modified project phases, impact matrix, 6-session implementation plan | ✅ Ready |

**Time estimate:** 8–9 hours (6 sessions)

---

## Complete Project Architecture (Integrated)

```
┌─────────────────────────────────────────────────────────────────────────┐
│                      TRINETX PROPOSAL GENERATOR                         │
│                   (No TriNetX API; Structural Guide Only)               │
└─────────────────────────────────────────────────────────────────────────┘

PHASE 1: FIND IDEA (Enhanced with Keywords)
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
Screen: IdeaScreen.jsx

Components:
  ├─ TherapeuticAreaSelector
  ├─ StudyTypeSelector (TTE pre-selected)
  ├─ IdeaInput (free text)
  ├─ PicoFields (A1 PICO extractor output)
  ├─ KeywordPanel (A1.5 keyword extractor output, editable) ← NEW
  ├─ NoveltyResult (A3 novelty + A3 keyword analysis) ← ENHANCED
  └─ BuildProposalButton (unlock when novelty.saturationFlag !== true)

Agents:
  ├─ A1 Rhetorical Scaffolding (Flash) → PICO seed
  ├─ A1.5 Keyword Extractor (Flash) ← NEW → { clinical, methodological, mechanistic }
  ├─ A2 Historian (Pro, async) → domain narrative
  └─ A3 Novelty (Pro) ← ENHANCED: uses keywords → { gap, saturation, keywordAnalysis }

AppState additions:
  ├─ keywords: { clinical, methodological, mechanistic, userGenerated, source, lastUpdated }
  └─ keywordStatus: 'idle' | 'extracting' | 'done' | 'error'

PHASE 2: BUILD/ITERATE (Enhanced with Keyword Coherence)
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
Agents:
  ├─ A3 Novelty (rerun with keywords if PICO refined)
  ├─ A6 Rubric Grader (Pro) ← ENHANCED: checks keyword coherence implicitly
  ├─ A7 Proposal Generator (Pro) ← NEW: weaves keywords naturally
  ├─ A8 Dependency Resolver (Pro) → revision plan (sorted by severity)
  ├─ A9 Span Rewriter (Flash) → surgical edits
  └─ A10 Regression Checker (Flash) → re-grade affected criteria

Outputs:
  ├─ gradeResult: { criteria[], severityBreakdown, antiHaloAudit, advancement }
  ├─ sentenceBank: with CoreSC labels
  └─ proposalText: with keywords integrated

PHASE 3: BUILD PROPOSAL (Rubric v2 + Optional Keyword Coverage UI)
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
Screen: StudioScreen.jsx

Components:
  ├─ ProposalPane (editable draft)
  ├─ RubricPane (criteria cards with severity/confidence badges)
  │  └─ Optional: KeywordCoverageCard (polish feature)
  ├─ RevisionOverlay (revision cards sorted by severity)
  └─ ExportButton (enabled when advancement=true)

Severity breakdown visible:
  ├─ Blocking failures (must fix): D1 (IRB), TTE2 (active comparator), TTE4 (index date)
  ├─ Critical failures (important): A1, A4, C2, TTE3, TTE7, TTE9
  └─ Improvable failures (refinement): D2, C5, E1, E2

PHASE 4: TRINEIX BUILDER (Structural Translation Guide, No API)
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
Screen: TriNetXGuideScreen.jsx (Educational Only)

Content:
  ├─ Keyword → ICD-10/RxNorm/CPT mapping table
  ├─ TriNetX structure translation (cohort definition → query logic)
  ├─ Index date + washout + follow-up specification
  ├─ Propensity score matching variable selection
  └─ Pre-TriNetX checklist

No API calls; student manually enters codes into live TriNetX platform.
```

---

## Implementation Sequence (Complete)

### **Track A: Rubric v2 (4 Sessions, 5–7 hours)**

**Session A1: Backend Agents (1.5 hrs)**
- [ ] Copy `rubricCriteria.js` → `server/agents/rubricCriteria.js`
- [ ] Copy `rubricAgent.js.corrected` → `server/agents/rubricAgent.js`
- [ ] Verify imports; test: `getCriteriaForStudyType('tte')` returns 26 criteria
- [ ] Smoke test: keyword fallback with TTE2 (positive + negative logic works)

**Session A2: API Wiring (1.5 hrs)**
- [ ] Update `server/index.js`: `POST /api/rubric/grade` accepts `domainNarrative`
- [ ] Update `StudioScreen.jsx`: pass `domainNarrative` to grade call
- [ ] Update `revisionAgent.js`: severity-sort failing criteria (SEVERITY_ORDER)
- [ ] Test: grade call returns `severity`, `confidence`, `severityBreakdown`, `antiHaloAudit`

**Session A3: Frontend UI (1.5 hrs)**
- [ ] Create `RubricPane.jsx`: severity summary + per-criterion severity/confidence badges
- [ ] Add CSS: `.severity-badge--blocking` (red), `--critical` (amber), `--improvable` (gray)
- [ ] Optional: `KeywordCoverageCard.jsx` (polish, can defer)
- [ ] Test: RubricPane renders severity breakdown correctly

**Session A4: Integration Testing (1 hour)**
- [ ] End-to-end smoke test per `CURSOR_IMPLEMENTATION_GUIDE.md` checklist
- [ ] Verify antiHaloAudit logging when batches flagged
- [ ] Regression: `advancement` gate unchanged; export still gated correctly

---

### **Track B: Keyword System (6 Sessions, 8–9 hours)**

**Session B1: Backend Infrastructure (1.5 hrs)**
- [ ] Create `server/agents/keywordExtractor.js` with A1.5 agent (Flash)
- [ ] Add `POST /api/keywords/extract` route to `server/index.js`
- [ ] Extend `AppContext.jsx`: add `keywords`, `keywordStatus`, `keywordEditMode` + reducer cases
- [ ] Test: extract keywords POST returns `{ keywords, rationale, coverage }`

**Session B2: Phase 1 UI Components (2 hrs)**
- [ ] Create `src/components/idea/KeywordPanel.jsx` + subcomponents:
  - `KeywordPanel` (main container)
  - `CoverageIndicator` (PICO coverage display)
  - `KeywordCategory` (view/edit mode toggle)
- [ ] Add CSS (keyword-pills, keyword-textarea, coverage styling)
- [ ] Hook KeywordPanel into IdeaScreen post-PICO
- [ ] Test: edit → save → AppState update works

**Session B3: A1.5 Integration (1.5 hrs)**
- [ ] Trigger `POST /api/keywords/extract` after PICO confirmation
- [ ] Display loading state while extracting
- [ ] Populate KeywordPanel with extracted keywords
- [ ] Allow user to edit + save refined keywords to AppState
- [ ] Test: extract → display → edit → persist

**Session B4: Phase 2 Agent Updates (1.5 hrs)**
- [ ] Update A3 novelty agent: accept `keywords` param → use in PubMed query builder
- [ ] Update A3 output: include `keywordAnalysis` (keywords found/missing)
- [ ] Update A6 rubric grader: accept `keywords` param → check coherence implicitly
- [ ] Update A7 proposal generator: accept `keywords` param → weave naturally
- [ ] Test: agents receive keywords; A3 output includes keywordAnalysis

**Session B5: Phase 4 Translation Guide (1.5 hrs)**
- [ ] Create `src/screens/Phase4Guide.jsx` (educational component)
- [ ] Build keyword → ICD-10/RxNorm/CPT mapping table
- [ ] Build TriNetX structure translation (no API calls)
- [ ] Add pre-TriNetX checklist
- [ ] Test: table displays correctly; links to example TriNetX features

**Session B6: Integration Testing (1 hour)**
- [ ] End-to-end: idea → PICO → keywords (extract + edit) → novelty (uses keywords) → proposal (keywords woven) → grade (keyword coherence) → Phase 4 (translate keywords to codes)
- [ ] Verify keywords accessible to A3, A6, A7
- [ ] Check Phase 4 guide accuracy (keywords → coding)

---

## Critical Path (Parallel Execution)

**Week 1: Rubric v2 + Phase 1 Keywords**
```
Day 1–2: Rubric v2 backend (Sessions A1–A2)
Day 3: Keyword backend (Session B1)
Day 4: Phase 1 UI — RubricPane + KeywordPanel (Sessions A3 + B2)
Day 5: Integration — both systems working (Sessions A4 + B3)
```

**Week 2: Phase 2–4 Integration**
```
Day 1–2: Phase 2 agent updates (Session B4)
Day 3: Phase 4 translation guide (Session B5)
Day 4–5: End-to-end testing (Session B6)
```

**Total: 10 Cursor sessions, ~15 hours, 2 weeks development time**

---

## Data Flow: Integrated Systems

```
IdeaScreen
  ├─ User inputs free-text idea
  ├─ POST /api/idea/extract (A1 PICO) → PICO seed
  ├─ Render PicoFields
  ├─ User confirms PICO
  │
  ├─ [SYNC] POST /api/keywords/extract (A1.5) → keywords
  ├─ [ASYNC] POST /api/novelty/research (A2 Historian) → domainNarrative
  │
  ├─ Render KeywordPanel (extracted keywords, editable)
  ├─ User optionally refines keywords
  ├─ AppState.keywords = { clinical, methodological, mechanistic, userGenerated }
  │
  ├─ User clicks "Build Proposal"
  ├─ POST /api/novelty/synthesize (A3 + keywords) → gap, saturation, keywordAnalysis
  │
  └─ → StudioScreen
      ├─ POST /api/proposal/generate (A7 + keywords) → proposalText
      ├─ POST /api/rubric/grade (A6 + keywords + domainNarrative) → gradeResult
      │  └─ gradeResult includes: severity, confidence, severityBreakdown, antiHaloAudit
      ├─ Render RubricPane (severity breakdown, badges)
      ├─ Optional: Render KeywordCoverageCard (polish)
      │
      ├─ [Revision loop if needed]
      ├─ POST /api/revision/plan (A8 + keywords context)
      ├─ POST /api/revision/apply (A9)
      ├─ POST /api/rubric/grade (A10 regression check)
      │
      ├─ advancement = true?
      │  ├─ Yes → Export button enabled
      │  └─ No → Show revision suggestions sorted by severity
      │
      └─ → Phase 4 (if advancement=true)
          ├─ Show TriNetXGuide
          ├─ Keyword → ICD-10/RxNorm mapping
          ├─ TriNetX structure translation
          ├─ Pre-TriNetX checklist
          └─ (Student manually logs into TriNetX, builds query using guide as reference)
```

---

## Success Criteria (Integrated)

### **Rubric v2**
- [ ] 26 criteria graded with severity/confidence metadata
- [ ] Stricter criteria (A4, B1, C5, TTE2, TTE7, TTE9) improve proposal quality
- [ ] TTE2 keyword fallback correctly rejects non-user comparators
- [ ] antiHaloCheck audit visible in server logs
- [ ] Advancement gate: 14/16 universal + 8/10 TTE (auto-fails block)
- [ ] No regressions: existing tests pass

### **Keyword System**
- [ ] Keywords extracted automatically post-PICO
- [ ] Keywords editable in Phase 1 KeywordPanel
- [ ] Keywords persistent in AppState, accessible to Phase 2 agents
- [ ] A3 novelty uses keywords → better PubMed queries + keywordAnalysis output
- [ ] A6 rubric checks keyword coherence (implicit in A4)
- [ ] A7 proposal weaves keywords naturally throughout narrative
- [ ] Phase 4 translation guide uses keywords as semantic bridge to TriNetX codes
- [ ] Student can export proposal + reference keywords → manually build TriNetX query

### **Integration**
- [ ] End-to-end flow: idea → PICO → keywords → novelty (keywords used) → proposal (keywords woven) → grade (keyword coherence) → Phase 4 (keywords → codes)
- [ ] No contradictions between rubric strictness + keyword coherence
- [ ] Severity sorting prioritizes keyword coherence issues correctly
- [ ] Phase 4 guide is accurate for all study types (TTE focused; others TBD)

---

## Files Ready for Cursor

```
/mnt/user-data/outputs/
├── RUBRIC_V2
│   ├── rubricCriteria.js                ← Copy to server/agents/
│   ├── rubricAgent.js.corrected         ← Copy to server/agents/rubricAgent.js
│   ├── RUBRIC_IMPROVEMENTS_SUMMARY.md   ← Reference
│   ├── FIXES_APPLIED.md                 ← Reference
│   └── CURSOR_IMPLEMENTATION_GUIDE.md   ← Implementation checklist
│
├── KEYWORD_SYSTEM
│   ├── KEYWORD_SYSTEM_ARCHITECTURE.md   ← Implementation specs
│   └── KEYWORD_INTEGRATION_TIMELINE.md  ← Timeline + impact
│
└── THIS FILE: COMPLETE_PROJECT_SUMMARY.md
```

---

## Questions Before Cursor Starts?

1. **Keyword extraction language**: Use Flash (cheap, fast) or Haiku (cheaper, slower)? → **Recommended: Flash**
2. **Phase 4 other study types**: Spec TTE only? Or also CE, disease association, descriptive? → **TTE first; others defer**
3. **Keyword UI polish (Phase 3)**: Must have KeywordCoverageCard, or optional? → **Optional polish, not blocking**
4. **Domain narrative in Phase 2**: Does A2 historian run in background during Phase 1? Or wait for novelty? → **Background async; available for Phase 2**

---

## Next Steps

1. **Cursor Session 1**: Start with Rubric v2 backend (Session A1)
2. **Cursor Session 2**: Parallel: Rubric API wiring + Keyword backend (A2 + B1)
3. **Cursor Sessions 3+**: Follow implementation sequence above (5–7 more sessions)

**Go live with both systems integrated in ~2 weeks.**

All specs are finalized, bugs fixed, and ready for implementation. No design decisions pending. 🚀
