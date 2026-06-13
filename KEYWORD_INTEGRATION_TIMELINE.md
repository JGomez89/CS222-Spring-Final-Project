# Keyword System Integration — Project Timeline & Impact

## Current Project Phases (Review)

```
Phase 1: Find Idea        ← PICO extraction, novelty validation
Phase 2: Build/Iterate    ← Refinement, mentor checkpoint (removed)
Phase 3: Build Proposal   ← Draft generation, rubric grading, revision loop
Phase 4: TriNetX Builder  ← Structural translation only (no API)
```

---

## Adding Keyword System — Modified Timeline

### **Phase 1: Find Idea (Enhanced)**

**Current flow:**
```
Free-text idea → A1 PICO extraction → A2 Historian (async) → A3 Novelty search
```

**New flow:**
```
Free-text idea 
  → A1 PICO extraction
  → A1.5 Keyword extraction (NEW) ✓
  → KeywordPanel UI (NEW) ✓
  → User confirms/refines keywords (NEW) ✓
  → A2 Historian (async)
  → A3 Novelty search (NOW uses keywords) ✓
```

**What changes:**
- After A1 PICO confirmation, **immediately trigger A1.5 keyword extractor** (fast, parallel to A2)
- **KeywordPanel displays & allows editing** before novelty search runs
- **A3 uses keywords** to build smarter PubMed queries
- **A3 output includes `keywordAnalysis`** (which keywords are novel?)
- **AppState keywords persist** through all downstream phases

**User experience:**
```
1. Write idea in free text
2. AI extracts PICO
3. AI extracts keywords (clinical, methodological, mechanistic)
4. User sees keywords, can refine or add own ("polypharmacy", "adherence")
5. Click "Build Proposal" → novelty search runs with keywords
```

**Time impact:** +30 sec (A1.5 is fast, parallel to A2 historian)

---

### **Phase 2: Build/Iterate (Enhanced)**

**Current flow:**
```
Refined PICO → Rubric grading (A6) → Revision loop (A8-A10)
```

**New flow:**
```
Refined PICO + persistent keywords
  → Rubric grading (A6 now checks keyword coherence) ✓
  → Revision suggestions prioritized by severity (existing) ✓
  → Optional: Keyword coverage card shows which keywords missing from proposal
```

**What changes:**
- **A6 rubric grader receives keywords** and checks coherence implicitly
  - "Are keywords distributed across P, I, C, O?"
  - "Do major keywords appear in background + methods?"
  - No new criterion; implicit in A4 (gap statement should name specific keywords distinguishing the study)
- **A7 proposal generator receives keywords** and weaves them naturally
  - Background: use clinical keywords to establish burden
  - Methods: use methodological keywords
  - Results template: use mechanistic keywords to explain mechanism
- **RevisionAgent sorts by severity** (existing); keywords inform which fixes are highest priority
- **Optional UI**: Show "Keyword Coverage Report" in RubricPane (polish feature, can add Phase 3)

**User experience:**
```
1. Proposal generated with keywords woven throughout
2. Rubric grading checks:
   - Does gap statement use specific keywords?
   - Are keywords coherent across P, I, C, O?
3. Revision suggestions prioritize by severity
4. Re-grade: keywords remain in proposal, better coherence score
```

**Time impact:** No change to Phase 2 duration; keywords are used but invisible to user

---

### **Phase 3: Build Proposal (Enhanced)**

**Current flow:**
```
Draft generation → Rubric grading → Revision loop → Export (advancement=true)
```

**New flow:**
```
Draft generation (uses keywords)
  → Rubric grading (checks coherence)
  → Optional: Keyword coverage card (NEW, optional polish)
  → Revision loop
  → Export (same gate: advancement=true)
```

**What changes:**
- **RubricPane optionally shows keyword coverage report**
  - Clinical keywords found: 7/9 ✓
  - Methodological keywords found: 5/6 ⚠️ (IPTW not mentioned)
  - Mechanistic keywords found: 3/5 ⚠️ (missing details)
  - Non-urgent; informational; doesn't block advancement
- **Revision cards show severity** (existing); keywords inform context
- **No structural change**; same grading thresholds, same advancement gate

**User experience:**
```
1. Rubric grades proposal (keywords implicit in scoring)
2. Optional: User sees "Keyword Coverage" card (which keywords are missing?)
3. Revision loop proceeds as normal
4. Student can manually add missing keywords if desired (not required)
5. Export when advancement=true
```

**Time impact:** +30 sec optional UI render (coverage card); no gating change

---

### **Phase 4: TriNetX Builder (Simplified)**

**Current plan:** No TriNetX API integration. Phase 4 is structural translation guide only.

**How keywords help:**

```
TriNetX Structure Translation Guide
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
Your keywords:
  Clinical: Type 2 diabetes, GLP-1 agonists, DPP-4 inhibitors, MACE
  Methodological: New-user design, PSM, real-world evidence
  Mechanistic: Incretin, glucose homeostasis

How these map to TriNetX structure:
  Type 2 diabetes          → ICD-10 E11.*
  GLP-1 agonists          → RxNorm 4233669 (semaglutide), etc.
  DPP-4 inhibitors        → RxNorm sitagliptin, linagliptin, etc.
  MACE                    → ICD-10 I21 (MI), I63 (stroke), V*x (mortality)
  New-user design         → 12-month washout lookback window
  PSM                     → Balance Cohorts tool (age, sex, comorbidities)
  Real-world evidence     → TriNetX US Collaborative Network data

Cohort builder checklist:
  ✓ Keyword → coding mapped?
  ✓ Index date consistent across both arms?
  ✓ Washout/lookback specified?
  ✓ Confounders selected for matching?
  ✓ Follow-up period & outcome defined?

If all ✓: Student is ready to log into TriNetX and build the query.
```

**What changes:**
- **Phase 4 component now includes keyword → TriNetX code mapping table**
- **Educational only**: Shows how keywords translate to ICD-10, RxNorm, TriNetX filters
- **No API calls**: Student must manually enter codes into TriNetX
- **Checklist before TriNetX**: Ensures proposal → query translation is coherent

**User experience:**
```
1. Proposal is rubric-passing + keyword-coherent
2. Phase 4 guide shows:
   - Which keywords map to which ICD-10 / RxNorm codes
   - How methodological keywords translate to TriNetX features (PSM, lookback, etc.)
3. Student uses guide as reference while building cohort query in TriNetX
4. No automated cohort building; manual entry into TriNetX platform
```

**Time impact:** No change; Phase 4 is educational/reference only

---

## Impact Matrix: What Changes With Keywords?

| Component | Without Keywords | With Keywords | Change |
|-----------|------------------|---------------|--------|
| **A1 PICO** | Extract 4 elements | Extract 4 elements | No change |
| **A1.5 Keywords** | N/A | Extract clinical, methodological, mechanistic | +New agent |
| **A2 Historian** | Retrieve domain context async | Retrieve domain context async | No change |
| **A3 Novelty** | Search: PICO keywords only | Search: PICO + extracted keywords | Better queries |
| **KeywordPanel UI** | N/A | Display keywords, allow editing | +New UI |
| **A6 Rubric** | Check PICO specificity | Check PICO + keyword coherence | More rigorous |
| **A7 Proposal** | Generate from PICO only | Generate with keywords woven in | Better coherence |
| **RubricPane UI** | Show pass/fail | Show pass/fail + optional keyword coverage | Optional polish |
| **RevisionAgent** | Sort by severity | Sort by severity (same) | No change |
| **Phase 4** | Structural guide only | Structural guide + keyword→code mapping | Enhanced reference |
| **TriNetX API** | None | None | No change (not integrated) |

---

## Implementation Sequence (Cursor)

### **Session 1: Backend Infrastructure (2 hours)**
- [ ] Create `server/agents/keywordExtractor.js` with A1.5 agent
- [ ] Add `POST /api/keywords/extract` route
- [ ] Extend AppContext with keywords fields + reducer

### **Session 2: Phase 1 UI + A1.5 Integration (2 hours)**
- [ ] Create `src/components/idea/KeywordPanel.jsx` + subcomponents
- [ ] Hook up KeywordPanel to IdeaScreen
- [ ] Trigger A1.5 keyword extraction post-PICO confirmation
- [ ] Test: extract → display → edit → persist to AppState

### **Session 3: Phase 2 Agent Updates (1.5 hours)**
- [ ] Update A3 novelty agent to accept keywords + use in PubMed query builder
- [ ] Update A3 output to include `keywordAnalysis` (keywords found/missing)
- [ ] Update A6 rubric grader to receive keywords + check coherence implicitly

### **Session 4: Phase 3 Proposal Agent + Optional UI (1.5 hours)**
- [ ] Update A7 proposal generator to weave keywords naturally
- [ ] Optional: Create `KeywordCoverageCard.jsx` for RubricPane
- [ ] Test: proposal generation → grading → keyword coherence feedback

### **Session 5: Phase 4 Translation Guide (1 hour)**
- [ ] Create `src/screens/Phase4Guide.jsx` (educate-only, no API)
- [ ] Build keyword → ICD-10/RxNorm mapping table
- [ ] Add checklist before TriNetX

### **Session 6: Integration Testing + Refinement (1 hour)**
- [ ] End-to-end smoke test: idea → PICO → keywords → novelty → proposal → export
- [ ] Verify keywords accessible to all Phase 2 agents
- [ ] Check Phase 4 translation guide accuracy

**Total: 9 hours, spread across 6 Cursor sessions (~1.5 hrs each)**

---

## Key Principles

1. **Keywords are persistent** — extracted once, used everywhere (Phase 2–4)
2. **Keywords are optional, not blocking** — nice to have, doesn't gate advancement
3. **A1.5 is fast** — Flash model, minimal latency
4. **Phase 4 is educational** — no TriNetX API; students manually build queries using keywords as reference
5. **No backwards-incompatible changes** — existing Phase 1–3 logic unchanged, keywords are additive

---

## Success Criteria

- [ ] Keywords extracted automatically after PICO confirmation
- [ ] Keywords visible & editable in Phase 1
- [ ] Keywords used by A3 novelty search (better PubMed queries)
- [ ] A6 rubric checks keyword coherence (implicit in A4 gap statement)
- [ ] A7 weaves keywords into proposal naturally
- [ ] Phase 4 translation guide maps keywords → TriNetX codes
- [ ] Student can export proposal + use keywords as reference for live TriNetX query building
- [ ] No regressions: existing tests pass, advancement gate unchanged

---

## Why Keywords Matter

**Before:**
- PICO is structured but isolated
- Novelty search uses broad domain + PICO keywords
- Proposal can be incoherent (keywords scattered, not integrated)
- Phase 4 guide has no semantic bridge from proposal to TriNetX codes

**After:**
- Keywords extracted automatically, structure + semantics explicit
- Novelty search is targeted (clinical + methodological keywords)
- Proposal is coherent (keywords woven through narrative)
- Phase 4 guide uses keywords as semantic bridge (keyword → ICD-10/RxNorm)
- Students understand their research space more deeply

**Example:** GLP-1 vs. DPP-4 study
```
Without keywords: PICO alone, broad novelty search, proposal mentions both drugs but doesn't explain why that combination is novel
With keywords: Student sees "GLP-1 AND DPP-4 in older adults" is the novel combination, novelty search validates it's not studied, proposal naturally emphasizes this unique angle
```
