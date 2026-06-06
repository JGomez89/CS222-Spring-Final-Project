# TriNetX Research Proposal Workspace — Project Specification

> **Cursor prompt:** Build a multi-step, agent-powered research proposal workspace specialized for TriNetX-based clinical studies. The app runs on an existing React + Express + Vite starter repo (see File Structure below). You are extending and replacing the starter's generic proposal generator with a domain-specific 4-phase pipeline for real-world evidence research. Read this entire document before writing any code.

---

## 1. Project Objective

Build a research proposal workspace that guides a student or early-career researcher through a structured 4-phase pipeline: finding a viable research idea, building a rigorous study design, writing a fundable proposal, and configuring a TriNetX-ready study. The app is specialized for the TriNetX real-world evidence platform (150M+ de-identified EHRs across 70 U.S. healthcare organizations).

The workflow is broken into four phases shown in a left-panel navigator. Each phase contains multiple tools displayed sequentially in the center panel. The app is not a single-page text generator — it is a multi-phase interactive workspace where agents perform specific tasks at each stage, with validation gates controlling forward progression.

**Primary differentiation from the baseline starter:**
- 4-phase pipeline with phase-level and tool-level gating
- Study-type selection loads a design template that drives all downstream agent behavior
- Novelty agent retrieves real prior literature from PubMed and flags duplication risk
- Pivot feature lets users pin/pivot PICO axes to find open research gaps
- Measurability matrix audits each study variable for EHR capture quality (no fabricated cohort counts — real-time TriNetX integration is not available)
- Mentor checkpoint gate blocks Phase 3 until a 1-page concept summary is acknowledged
- Study-type-specific binary rubric grader (yes/no per criterion, not numeric scores)
- Phase 4 translates the approved proposal into TriNetX query logic and generates a CONSORT-style cohort diagram
- Version history with revert (right panel, Google AI Studio style)

---

## 2. Tech Stack

Build on top of the existing starter repo. Do not start from scratch.

```
Starter repo: https://github.com/FYYFU/CS222-Spring-Final-Project
Framework:    React 19 + Vite (frontend)
Backend:      Node.js + Express 5 (server/)
LLM:          Claude API via Anthropic (or compatible OpenAI endpoint via env)
Styling:      Tailwind CSS (add it) + CSS variables for theming
Icons:        lucide-react (already installed)
PDF export:   Keep existing pdfExport.js
```

Add these dependencies:
```bash
npm install tailwindcss @tailwindcss/vite axios
```

Environment variables (extend existing .env.example):
```
LLM_API_KEY=          # Anthropic or OpenAI-compatible key
LLM_API_URL=          # defaults to https://api.anthropic.com/v1
LLM_MODEL=            # e.g. claude-sonnet-4-20250514
PUBMED_API_KEY=        # optional, for novelty agent (free NCBI key)
CORS_ORIGIN=          # defaults to *
PORT=8787
```

---

## 3. Application Layout — Component Structure

```
src/
  App.jsx                        ← root layout, state orchestration
  components/
    layout/
      TopBar.jsx                 ← app title, version toggle, status
      LeftNav.jsx                ← phase list with status icons, hands-off mode
      RightPanel.jsx             ← version history + artifacts (slide-in)
    phases/
      phase1/
        TherapeuticAreaSelector.jsx
        StudyTypeSelector.jsx
        PicoBuilder.jsx
        NoveltyAgent.jsx
        FeasibilityChecker.jsx
        PivotExplorer.jsx
        GapIdentifier.jsx
      phase2/
        PicoRefiner.jsx
        TemplateStudyMatcher.jsx
        IndexEventBuilder.jsx
        ConfounderClassifier.jsx
        CohortDefinitionBuilder.jsx
        MentorCheckpoint.jsx
      phase3/
        BackgroundWriter.jsx
        MethodsWriter.jsx
        LimitationsGenerator.jsx
        RubricGrader.jsx
        ProposalAssembler.jsx
        BroaderImpactWriter.jsx
      phase4/
        CohortVisualizer.jsx
        QueryBuilderGuide.jsx
        TemporalMapper.jsx
        AnalysisChecklist.jsx
    shared/
      BinaryBadge.jsx            ← YES / NO badge component
      ProsCons.jsx               ← collapsible dropdown for section concerns
      PhaseGate.jsx              ← gate component that blocks phase advancement
      ToolGate.jsx               ← gate component that blocks tool advancement within a phase
      CodeChip.jsx               ← styled chip for ICD-10 / RxNorm / CPT codes
      MeasurabilityMatrix.jsx    ← shared table used in Phase 2 and Phase 3
```

---

## 4. Workflow Phases

The left nav shows four phases. Each phase expands to show its internal tools as sub-items. Users can navigate backward freely within and across phases. Gates block forward advancement until requirements are met.

Phase status: complete ✓ | active ● | locked ○

---

### Phase 1 — Find an Idea

**Purpose:** Discover a research gap worth pursuing and validate feasibility before any design work begins.

**Entry:** Student clinical interests
**Exit to Phase 2:** Validated PICO, gap statement, feasibility estimate

---

#### Tool 1.1 — Therapeutic Area Selector

**Goal:** Establish the clinical domain that seeds all downstream novelty search, code suggestions, and rubric criteria.

**UI:** Grid of selectable cards from 31 clinical domains. Primary area required; secondary area optional.

**State output:** `therapeuticArea.primary`, `therapeuticArea.secondary`

**Gate:** Primary area selected.

---

#### Tool 1.2 — Study Type Selector

**Goal:** Lock the design frame for the entire pipeline. The selected type drives PICO constraints, confounder expectations, Phase 3 rubric criteria, and Phase 4 analysis recommendations.

**UI:** Six card options. Each card shows: study type name, one-line description, TriNetX function used, whether PSM is required.

| # | Name | TriNetX Function | PSM Required | Default Stat |
|---|------|-----------------|-------------|-------------|
| 1 | **Target Trial Emulation** | Compare Outcomes | Yes | Cox HR + KM |
| 2 | Comparative Effectiveness | Compare Outcomes | Yes | Cox HR + KM |
| 3 | Disease Association / Risk Factor | Compare Cohort | Yes | Risk Ratio / HR |
| 4 | Descriptive / Epidemiological | Analyze Outcomes | No | Incidence, Prevalence |
| 5 | Drug Safety / Pharmacovigilance | Compare Outcomes | Yes | Risk Ratio |
| 6 | Rare Disease Characterization | Analyze Outcomes | No | Prevalence, SMD |

**Focus for Phase 1 build:** Target Trial Emulation is the primary template. Build TTE fully; stub the other five.

**What a template loads into state:**
```js
designTemplate: {
  trinetxFunction: "Compare Outcomes",
  cohortCount: 2,
  psmRequired: true,
  defaultStatistic: "Cox HR + Kaplan-Meier",
  indexEventRequired: true,
  activeComparatorRequired: true,
  newUserDesignRequired: true,
  requiredArtifacts: ["cohort_diagram", "table_1", "km_curve"],
  phase2Questions: [
    "What is the index event (treatment initiation, diagnosis, procedure)?",
    "What drug or intervention defines Cohort A?",
    "What is the active comparator for Cohort B (not non-users)?",
    "What is the washout period to enforce a new-user design?",
    "What is the primary outcome (must be a hard EHR-coded endpoint)?",
    "What is the intended follow-up window after index?",
    "List 3–5 key confounders you plan to include in PSM."
  ],
  rubricCriteria: []  // populated from rubricsByStudyType in agents/rubricAgent.js
}
```

**Gate:** Selection required to proceed.

---

#### Tool 1.3 — PICO Builder

**Goal:** Force a single, well-formed research question. Rejects compound questions. Outputs one interrogative sentence that anchors the entire proposal.

**UI:**
- Large textarea: "Describe your research idea in plain language"
- "Extract PICO" button triggers agent
- PICO card with editable fields: Population, Intervention/Exposure, Comparator, Outcome, Timeframe
- Inline warning if compound question detected

**Agent call:** `POST /api/pico/extract`
- Input: `{ studyType, therapeuticArea, rawIdea }`
- Output: `{ population, exposure, comparator, outcome, timeframe, warnings[] }`

**Gate:** All five PICO fields non-empty; no unresolved compound-question warning.

---

#### Tool 1.4 — Novelty Agent

**Goal:** Retrieve the closest existing TriNetX and PubMed studies; assess duplication risk; generate a preliminary gap statement.

**UI:**
- "Run novelty check" button
- Results card: top 3 prior studies (title, year, PMID link, one-line summary, closeness label: Exact / Adjacent / Distant)
- Gap statement (AI-generated, editable textarea)
- Overall novelty flag: 🔴 High overlap / 🟡 Adjacent / 🟢 Novel space
- If high overlap: "Enter Pivot mode →" CTA button

**Agent call:** `POST /api/novelty/check`
- Input: `{ pico, studyType, therapeuticArea }`
- Output: `{ priorWork: [{ title, year, pmid, summary, closeness }], gapStatement, noveltyFlag }`
- Implementation: LLM with web_search targeting PubMed + `trinetx site:pubmed.ncbi.nlm.nih.gov`

**Gate:** Novelty check must be run. User must acknowledge result before proceeding (any flag passes).

---

#### Tool 1.5 — Feasibility Checker

**Goal:** Provide a rough estimate of whether the proposed cohort is large enough to yield meaningful results before design work begins.

**UI:**
- Auto-runs after PICO is complete (or manual "Check feasibility" button)
- Output card: approximate patient population estimate based on LLM domain knowledge, feasibility flag (Viable / Marginal / Too Narrow), brief rationale
- Warning if cohort likely too small for PSM-based analysis

**Agent call:** `POST /api/feasibility/estimate`
- Input: `{ pico, studyType, therapeuticArea }`
- Output: `{ estimate: string, feasibilityFlag: "viable"|"marginal"|"narrow", rationale }`
- **Note:** This is an LLM-based estimate using domain knowledge — no real-time TriNetX data access. Do not display fabricated patient counts as if they were live platform data.

**Gate:** None — informational only. Red flag triggers advisory, not block.

---

#### Tool 1.6 — Pivot Explorer

**Goal:** When a research axis is saturated, help the student pin what they care about and pivot the crowded dimension to find an adjacent open gap.

**UI:**
- PICO axes displayed as five rows: Population, Exposure, Comparator, Outcome, Timeframe
- Each row has a toggle: PIN (lock icon) | PIVOT (shuffle icon)
- At least one axis must be set to PIVOT
- "Generate variants" button → agent produces 3–4 candidate study specs
- Each variant card shows: the pivoted value, novelty flag (🟢🟡🔴), measurability flag (Capturable / Partial / Poor), rationale
- User clicks "Use this variant" → loads into state, returns to Tool 1.3 with updated PICO

**Agent call:** `POST /api/pivot/generate`
- Input: `{ pico, pinnedAxes: string[], pivotAxes: string[], priorWork[], studyType }`
- Output: `{ variants: [{ id, label, spec: PICO, noveltyFlag, measurabilityFlags[], rationale }] }`

**Gate:** Optional — skippable. Pre-highlighted if user arrives from a high-overlap novelty result.

---

#### Tool 1.7 — Gap Identifier

**Goal:** Produce the finalized 3-part gap statement that passes to Phase 2 and anchors the Background section in Phase 3.

**UI:**
- Editable text area, pre-populated from novelty agent output
- Structured frame shown as guide: (1) why the problem matters clinically, (2) what is already known, (3) what gap remains
- "Regenerate" button to re-run agent with current PICO
- Links to UCR scholarly portal and structured gap-finding resources

**Gate:** Gap statement non-empty; user explicitly confirms before advancing to Phase 2.

---

### Phase 2 — Build / Iterate on an Idea

**Purpose:** Refine the validated concept into a rigorous, mentor-ready research design. Iteration loops back to Phase 1 via the pivot feature if the idea needs rethinking.

**Entry:** Validated PICO, gap statement, feasibility estimate from Phase 1
**Exit to Phase 3:** Refined PICO, cohort definitions, confounder list, mentor approval

---

#### Tool 2.1 — PICO Refiner

**Goal:** Narrow the research question specificity. Rejects compound aims.

**UI:**
- Pre-populated from Phase 1 PICO
- Editable fields for each dimension with guided prompts:
  - Population: age range, sex, prior conditions
  - Intervention: drug class vs. specific agent decision
  - Comparator: active drug vs. non-user decision (non-user triggers warning)
  - Outcome: primary vs. surrogate endpoint choice
- Compound-aim detector runs on save

**Gate:** All fields refined; no compound-aim warning.

---

#### Tool 2.2 — Template Study Matcher

**Goal:** Find a published peer-reviewed TriNetX or RWE study on the same disease + drug pair to serve as a methodological "recipe."

**UI:**
- "Find template study" button
- Results: up to 3 candidate studies with title, year, PMID, design summary, why it matches
- User selects one as the template
- Selected study is surfaced in Phase 3 Background writer and citation list

**Agent call:** `POST /api/template/match`
- Input: `{ pico, studyType, therapeuticArea }`
- Output: `{ candidates: [{ title, year, pmid, designSummary, matchRationale }] }`

**Gate:** Template study selected (or user explicitly skips with acknowledgment).

---

#### Tool 2.3 — Index Event + Time Window Builder

**Goal:** Define explicit time-zero for both cohorts. Prevents immortal time bias and temporal logic errors before any writing begins.

**UI:**
- Index event description + time-zero definition (first Rx fill / diagnosis date / procedure date)
- Washout period: number field + "months prior to index" label (TTE/CE only)
- Follow-up window: start (days after index) + end (days after index)
- Censoring conditions: add/remove rows

**Gate:** Index event defined; follow-up window set; at least one censoring condition stated; washout defined if study type requires it.

---

#### Tool 2.4 — Confounder / Mediator Classifier

**Goal:** Distinguish confounders (include in PSM), mediators (exclude from PSM), and effect modifiers (stratify by). Prevents the PSM errors taught in Novak's Week 3.

**UI:**
- Variable list seeded from Phase 2 cohort definitions and study type template
- Each variable has a type toggle: Confounder / Mediator / Effect Modifier
- Brief rationale field per variable
- Domain-specific comorbidity suggestions based on therapeutic area

**Agent call:** `POST /api/confounders/classify`
- Input: `{ pico, studyType, therapeuticArea, variableList }`
- Output: `{ classifications: [{ variable, type, rationale }] }`

**Gate:** At least 4 variables classified as confounders if PSM required.

---

#### Tool 2.5 — Cohort Definition Builder

**Goal:** Write plain-language inclusion and exclusion criteria using the DDPML mnemonic (Demographics, Diagnoses, Procedures, Medications, Labs). No ICD codes here — those belong in Phase 4.

**UI:**
- Cohort A (Exposed): description field + inclusion criteria list + exclusion criteria list
- Cohort B (Comparator): same structure + comparator type selector (Active drug | Non-users with confounding-by-indication warning)
- DDPML category tag on each criterion row
- Add/remove rows for each list
- "Suggest criteria" button triggers agent based on therapeutic area + PICO

**Agent call:** `POST /api/cohort/suggest`
- Input: `{ pico, studyType, therapeuticArea, designTemplate }`
- Output: `{ inclusionSuggestions: string[], exclusionSuggestions: string[] }`

**Measurability matrix (embedded):** After criteria are set, a lightweight version of the measurability matrix auto-runs for the primary exposure, comparator, and outcome. Full matrix available in Phase 3.

**Gate:** Minimum 2 inclusion and 2 exclusion criteria per cohort; comparator type set.

---

#### Tool 2.6 — Mentor Checkpoint Gate

**Goal:** Required pause before Phase 3. Generates a shareable 1-page concept summary for faculty mentor review. Phase 3 is locked until mentor review is acknowledged.

**UI:**
- Auto-generated 1-page concept summary: PICO + study design + feasibility estimate + template study
- "Download as PDF" button
- "Mark as reviewed" checkbox + optional mentor name field
- Phase 3 unlocks only after checkbox is checked

**Gate:** Mentor review acknowledged (blocking gate — no workaround).

---

### Phase 3 — Build Proposal

**Purpose:** Transform the refined design into a 2–3 page proposal document and validate it against a study-type-specific rubric before advancing to Phase 4.

**Entry:** Mentor-approved design from Phase 2
**Exit to Phase 4:** Approved proposal, rubric scorecard, TriNetX-ready summary

---

#### Tool 3.1 — Background + Significance Writer

**Goal:** Generate the 3-part background section: (1) clinical burden, (2) what is known, (3) the gap this study fills.

**UI:**
- "Generate background" button → agent drafts section
- Editable textarea with word-count indicator (target: ~⅓ of total proposal)
- ProsCons dropdown shows AI-generated concerns per sub-section
- Cites template study + 2–3 landmark papers from novelty agent results

**Agent call:** `POST /api/proposal/background`
- Input: `{ pico, gapStatement, templateStudy, priorWork, therapeuticArea }`
- Output: `{ content: string, concerns: [{ text, type }] }`

**Gate:** Section non-empty; no unresolved auto-fail concerns.

---

#### Tool 3.2 — Approach / Methods Writer

**Goal:** Generate plain-language methods: study design → cohort definitions → index event → primary outcome → analysis approach.

**UI:**
- "Generate methods" button → agent drafts section
- Editable textarea with word-count indicator (enforces ≤50% of total proposal word count)
- ProsCons dropdown for AI concerns
- No ICD codes in proposal text — those surface in Phase 4

**Agent call:** `POST /api/proposal/methods`
- Input: `{ studyType, pico, cohortDefinitions, indexEvent, outcomes, psmCovariates, designTemplate }`
- Output: `{ content: string, concerns: [{ text, type }] }`

**Gate:** Section non-empty; word count ≤50% of proposal total.

---

#### Tool 3.3 — Measurability Matrix + Limitations Generator

**Goal:** Full measurability audit of all study variables. Red rows must be resolved (proxy or flagged as limitation) before drafting is complete. Resolved red rows auto-populate the Limitations section.

**UI — Measurability Matrix:** Table with one row per variable.
- Columns: Variable | Category | Capture Quality | Rationale | Action
- Capture quality: 🟢 Well captured / 🟡 Partial / 🔴 Poorly captured
- Actions for partial/red rows: `Add proxy` | `Flag as limitation` | `Override`
- Variables assessed: exposure, comparator, primary outcome, secondary outcomes, PSM covariates, index event

**Agent call:** `POST /api/measurability/assess`
- Input: `{ variables: [{ name, code, codeSystem, category }], studyType }`
- Output: `{ assessments: [{ variable, capture, rationale, commonIssue }] }`

**UI — Limitations Generator:** Below matrix, pre-seeded with:
- Auto-populated items from red rows flagged above
- TriNetX-specific boilerplate options: EHR capture bias, residual confounding, network variability, missing geographic + insurance data
- Student selects + customizes each limitation

**Gate (matrix):** All red rows have either `proxy` set or `flaggedAsLimitation: true`.

---

#### Tool 3.4 — Study-Type Rubric Grader

**Goal:** Grade the proposal against design-appropriate binary criteria. Failures return the student to Phase 2 for design revision.

**UI:**
- "Grade proposal" button
- Results table: Criterion | Category | Verdict | Evidence | Fix
- `BinaryBadge` per verdict (YES = pass, NO = fail)
- Summary bar: X / Y passed
- "Apply all fixes" button → sends all NO rows to revision agent
- Individual "Fix" per NO row → targeted revision of that section
- Auto-fail criteria displayed with red border — block Phase 4 regardless of total score

**Agent call:** `POST /api/rubric/grade`
- Input: `{ proposal: { sections }, studyType, rubricCriteria: string[] }`
- Output: `{ grades: [{ criterion, category, verdict: "yes"|"no", evidence, suggestion }], summary: { passed, failed, total } }`

**System prompt for grader:**
```
You are a strict research proposal reviewer. For each criterion, search the proposal text for explicit evidence.
Return "yes" ONLY if evidence is clearly present in the text. Return "no" if absent, vague, or implied but unstated.
For "no" verdicts, provide a one-sentence concrete suggestion for what to add.
Output JSON only. Do not add commentary outside the JSON structure.
```

**Rubric criteria — Universal (all study types):**
- Single focused research question (not compound)
- All four PICO elements present and identifiable
- Question answerable with retrospective EHR data
- Specific gap statement naming population + exposure + outcome gap
- Clinical burden established before literature review
- At least one prior study cited
- Study design explicitly labeled by recognized epidemiological term
- Cohort defined in plain language (≥2 inclusion, ≥1 exclusion)
- Primary outcome specified and EHR-measurable
- Feasibility acknowledged
- IRB status stated (**auto-fail if absent**)
- At least one specific limitation named
- Timeline present
- Methods ≤50% of total word count

**Rubric criteria — Target Trial Emulation (added to universal):**
- Target trial explicitly described
- Active comparator used — not non-users (**auto-fail if violated**)
- New-user (incident user) design specified
- Index date (time-zero) explicitly defined for both arms (**auto-fail if missing**)
- Washout period with duration specified
- Eligibility criteria applied symmetrically to both arms
- Follow-up period fully defined (start, max duration, censoring condition)
- ITT or per-protocol analytic approach named
- Confounding by indication explicitly acknowledged
- Confounder adjustment method and variable categories described

**Pass threshold (Universal):** ≥14/16 AND D1 (IRB) must pass.
**Pass threshold (TTE):** ≥8/10 AND TTE2 (active comparator) AND TTE4 (index date) must pass.
**Failure:** Returns student to Phase 2 with specific revision instructions per failed criterion.

---

#### Tool 3.5 — Proposal Assembler

**Goal:** Combine all section outputs into a structured 2–3 page document ready for mentor submission and Phase 4 configuration.

**UI:**
- Proposal displayed section by section, each in a collapsible card with editable textarea
- Each section heading has a ProsCons dropdown (▼) for AI-generated concerns
- Word count + page estimate in header
- "Download as PDF" and "Download as MD" buttons
- "Proceed to Phase 4" button (gated on rubric pass)

**Proposal sections (hybrid GRFP + TriNetX):**
1. Significance & Motivation
2. Novelty Statement (from Phase 1 gap identifier)
3. Research Question & Hypothesis
4. Methods — Study Design
5. Methods — Cohort Definition
6. Methods — Comparator & Index Event
7. Methods — Propensity Score Matching
8. Methods — Outcomes & Statistics
9. Measurability & Limitations (auto-populated from matrix)
10. Broader Impacts (optional)
11. Human Subjects (auto: DNHSR #30442 boilerplate)
12. Timeline & Planned Artifacts
13. References (auto: Palchuk MB et al. JAMIA Open 2023; + novelty agent citations)

**Gate:** Rubric pass required (≥ threshold AND all auto-fail criteria passed).

---

#### Tool 3.6 — Broader Impact Writer (Optional)

**Goal:** "If hypothesis confirmed, what changes clinically?" Written for a non-expert reviewer. Required for fellowship applications; optional otherwise.

**UI:**
- Toggle to include/exclude section
- "Generate broader impact" button → agent drafts paragraph
- Editable textarea

**Agent call:** `POST /api/proposal/broaderimpact`
- Input: `{ pico, studyType, therapeuticArea, gapStatement }`
- Output: `{ content: string }`

**Gate:** None — optional section.

---

### Phase 4 — TriNetX Study Builder

**Purpose:** Translate the approved proposal into TriNetX-ready study configuration. Bridges proposal language and platform query logic.

**Entry:** Approved proposal from Phase 3
**Exit (Terminal):** CONSORT cohort diagram, TriNetX query structure, temporal relationship map, pre-analysis checklist

---

#### Tool 4.1 — Cohort Visualizer

**Goal:** Generate a CONSORT-style cohort flowchart from the proposal's inclusion/exclusion criteria. Export-ready for manuscript submission.

**UI:**
- Auto-generated flowchart from Phase 2 cohort definitions
- Matches the Novak bootcamp cohort diagram format (one-study, two-study, and three-study variants)
- Placeholder patient counts (n=yyy,yyy) — no fabricated live counts
- Export as PNG and PDF
- Editable labels for each box

**Agent call:** `POST /api/diagram/generate`
- Input: `{ studyType, cohortA, cohortB, inclusionCriteria, exclusionCriteria, indexEvent, psmRequired }`
- Output: `{ diagramSpec: object }` — rendered client-side as SVG

**Gate:** None — required output but no block.

---

#### Tool 4.2 — Query Builder Guide

**Goal:** Translate plain-language cohort definitions from Phase 2 into TriNetX query structure. Shows exactly how to build each group in the platform.

**UI:**
- Side-by-side view: plain-language criteria (left) → TriNetX query structure (right)
- TriNetX structure shows: MUST HAVE groups, CANNOT HAVE terms, Group Rules (AND / OR / AND NOT), Relationship constraints
- CodeChip components for suggested ICD-10, RxNorm, CPT, LOINC codes per criterion
- "Suggest codes" button per criterion row

**Agent call:** `POST /api/codes/suggest`
- Input: `{ criterion, fieldType: "exposure"|"outcome"|"confounder"|"exclusion", pico }`
- Output: `{ suggestions: [{ code, system, label, captureQuality }] }`

**Gate:** None — reference output.

---

#### Tool 4.3 — Temporal Relationship Mapper

**Goal:** Map index events and time windows to TriNetX relationship logic. Prevents immortal time bias errors.

**UI:**
- Visual timeline showing: washout lookback → index date → follow-up window → censoring events
- Each element mapped to TriNetX relationship constraint language: "X occurred on or before Y," washout lookback, follow-up cutoffs
- Copy-paste ready relationship strings for TriNetX query builder

**Gate:** None — reference output.

---

#### Tool 4.4 — Analysis Plan Checklist

**Goal:** Confirm TriNetX tools match the study type. Final gate before running the study on the platform.

**UI:**
- Checklist: each item corresponds to a TriNetX platform tool or setting
  - Compare Outcomes tool selected (CE/TTE/Drug Safety)
  - Kaplan-Meier enabled (if time-to-event)
  - Cox Proportional Hazards enabled (if TTE/CE)
  - Treatment Pathways configured (if applicable)
  - PSM variables loaded and verified
  - Outcomes starred and ready
- Each item: checkbox + "What this means in TriNetX" tooltip

**Gate:** All checklist items confirmed before terminal output is finalized.

---

## 5. Left Panel — Phase Navigator

The left nav shows four phase-level items. Each phase expands to show sub-tools as indented items. Phase status and individual tool status both track independently.

```
┌──────────────────────────┐
│  TriNetX                 │  ← logo area, top nav
│  Proposal Workspace      │
├──────────────────────────┤
│ ✓  Phase 1: Find Idea    │  ← complete
│    ✓ Therapeutic Area    │
│    ✓ Study Type          │
│    ✓ PICO Builder        │
│    ✓ Novelty Agent       │
│    ✓ Feasibility Check   │
│    ○ Pivot Explorer      │  ← skipped/optional
│    ✓ Gap Identifier      │
│ ●  Phase 2: Build Design │  ← active phase
│    ✓ PICO Refiner        │
│    ✓ Template Matcher    │
│    ● Index Event         │  ← active tool
│    ○ Confounder Class.   │
│    ○ Cohort Definition   │
│    ○ Mentor Checkpoint   │
│ ○  Phase 3: Proposal     │  ← locked
│ ○  Phase 4: TriNetX      │  ← locked
├──────────────────────────┤
│ ⚡ Hands-off mode        │  ← bottom of sidebar
└──────────────────────────┘
```

"Hands-off mode": On click, runs Phases 1–3 sequentially with minimal prompts, requiring only the raw idea text and therapeutic area. User still must acknowledge the mentor checkpoint gate.

---

## 6. Right Panel — Versions & Artifacts

White panel, fixed 280px. Collapsible to icon-only sidebar.

Structure:
- Top bar: "New Version" + "Hide" buttons
- Primary CTA button: "Export Proposal" (yellow-gold, full-width)
- Version list: each version is a card showing step label, timestamp, star toggle, revert button
- Artifacts section below divider:
  - 📄 Cohort definition JSON
  - 📊 Measurability matrix CSV
  - 🖼 CONSORT diagram PNG/PDF
  - 📝 Full proposal MD
  - 📑 Full proposal PDF

Starred versions: pinned to top of list. Unstarred: chronological order below.

Version snapshots are deep copies of the entire `proposalState` object. Revert replaces current state with snapshot.

---

## 7. ProsCons Dropdown Component

Appears beside each proposal section heading in Phase 3. On click, expands a panel showing AI-generated concerns for that section.

Each concern has: text, type (warning / missing / suggestion), dismissable flag.
- Dismissed concerns are crossed out but persist (user acknowledges the trade-off)
- "Fix" button sends the specific concern to the revision agent for that section only

---

## 8. CodeChip Component

Matches TriNetX Query Builder chip style. Each chip row: code system badge | code value (monospace) | label | patient count (right-aligned, no unit label).

Code systems: ATC, RxNorm, ICD-10-CM, CPT, LOINC — each with distinct badge color from the design system.

OR connector: solid pill badge between chip rows. MUST HAVE / CANNOT HAVE columns: side-by-side 50/50 split with search input at top.

---

## 9. State Schema

```js
const proposalState = {
  // Phase 1
  therapeuticArea: { primary: null, secondary: null },
  studyType: null,              // "tte" | "ce" | "da" | "de" | "ds" | "rd"
  designTemplate: {},
  rawIdea: "",
  pico: { population: "", exposure: "", comparator: "", outcome: "", timeframe: "" },
  noveltyResult: {
    priorWork: [],              // [{ title, year, pmid, summary, closeness }]
    gapStatement: "",
    noveltyFlag: null           // "high" | "adjacent" | "novel"
  },
  feasibility: {
    estimate: "",
    feasibilityFlag: null,      // "viable" | "marginal" | "narrow"
    rationale: ""
  },
  pivotAxes: {
    population: { pinned: true, value: "" },
    exposure: { pinned: true, value: "" },
    comparator: { pinned: false, value: "" },
    outcome: { pinned: false, value: "" },
    timeframe: { pinned: true, value: "" }
  },
  pivotCandidates: [],
  gapStatement: "",             // finalized in Tool 1.7

  // Phase 2
  refinedPico: { population: "", exposure: "", comparator: "", outcome: "", timeframe: "" },
  templateStudy: null,          // { title, year, pmid, designSummary }
  indexEvent: { description: "", timeZero: "", washoutMonths: null },
  followUp: { startDays: 1, endDays: 365, censoringConditions: [] },
  confounders: [],              // [{ variable, type: "confounder"|"mediator"|"modifier", rationale }]
  cohortA: { description: "", inclusion: [], exclusion: [] },
  cohortB: { description: "", inclusion: [], exclusion: [], comparatorType: null },
  mentorCheckpoint: { acknowledged: false, mentorName: "" },

  // Phase 3
  measurability: [],            // [{ variable, capture, rationale, action, proxy }]
  limitations: [],              // derived from measurability red rows + student selections
  draft: {
    sections: {},               // keyed by section ID → { content, concerns }
  },
  rubricGrades: [],             // [{ criterion, category, verdict, evidence, suggestion }]
  rubricSummary: {},            // { passed, failed, total, autoFailViolations }

  // Phase 4
  cohortDiagramSpec: {},        // rendered SVG spec
  queryStructure: {},           // TriNetX query breakdown per cohort
  temporalMap: {},              // index event timeline + relationship strings
  analysisChecklist: [],        // [{ item, confirmed }]

  // App
  activePhase: 1,
  activeTool: "therapeuticArea",
  completedTools: [],
  versions: [],                 // [{ id, timestamp, toolLabel, snapshot }]
  handsOffMode: false
}
```

---

## 10. Server Routes

Extend `server/index.js` with these routes. Keep existing routes.

```
POST /api/pico/extract           → agents/picoAgent.js
POST /api/novelty/check          → agents/noveltyAgent.js
POST /api/feasibility/estimate   → agents/feasibilityAgent.js
POST /api/pivot/generate         → agents/pivotAgent.js
POST /api/template/match         → agents/templateAgent.js
POST /api/confounders/classify   → agents/confounderAgent.js
POST /api/cohort/suggest         → agents/cohortAgent.js
POST /api/codes/suggest          → agents/codeAgent.js
POST /api/measurability/assess   → agents/measurabilityAgent.js
POST /api/proposal/background    → agents/proposalAgent.js
POST /api/proposal/methods       → agents/proposalAgent.js
POST /api/proposal/broaderimpact → agents/proposalAgent.js
POST /api/rubric/grade           → agents/rubricAgent.js
POST /api/diagram/generate       → agents/diagramAgent.js
```

All agents follow this pattern:
```js
// agents/picoAgent.js
export async function extractPico({ studyType, therapeuticArea, rawIdea }) {
  const response = await callLLM({
    system: PICO_SYSTEM_PROMPT,
    user: `Study type: ${studyType}\nTherapeutic area: ${therapeuticArea}\n\nResearch idea: ${rawIdea}`,
    responseFormat: "json"
  });
  return JSON.parse(response);
}
```

Shared LLM wrapper:
```js
// agents/llmClient.js
export async function callLLM({ system, user, responseFormat = "text", maxTokens = 2000 }) {
  // wraps fetch to LLM_API_URL with auth header
  // parses content[0].text
  // returns string or parsed JSON
}
```

---

## 11. File Structure (Final)

```
CS222-Spring-Final-Project/
├── server/
│   ├── index.js                      ← extend with new routes
│   ├── proposalGenerator.js          ← keep (legacy baseline)
│   ├── pdfExport.js                  ← keep
│   └── agents/
│       ├── llmClient.js              ← NEW: shared LLM wrapper
│       ├── picoAgent.js              ← NEW
│       ├── noveltyAgent.js           ← NEW
│       ├── feasibilityAgent.js       ← NEW
│       ├── pivotAgent.js             ← NEW
│       ├── templateAgent.js          ← NEW
│       ├── confounderAgent.js        ← NEW
│       ├── cohortAgent.js            ← NEW
│       ├── codeAgent.js              ← NEW
│       ├── measurabilityAgent.js     ← NEW
│       ├── proposalAgent.js          ← NEW (background, methods, broaderimpact)
│       ├── rubricAgent.js            ← NEW
│       └── diagramAgent.js           ← NEW
├── src/
│   ├── App.jsx                       ← REPLACE with new layout
│   ├── main.jsx                      ← keep
│   ├── index.css                     ← REPLACE with CSS variables + Tailwind
│   ├── context/
│   │   └── ProposalContext.jsx       ← NEW: global state
│   ├── hooks/
│   │   └── useVersioning.js          ← NEW: localStorage version snapshots
│   ├── data/
│   │   └── studyTypes.js             ← NEW: template definitions per study type
│   └── components/
│       ├── layout/
│       │   ├── TopBar.jsx
│       │   ├── LeftNav.jsx
│       │   └── RightPanel.jsx
│       ├── phases/
│       │   ├── phase1/
│       │   │   ├── TherapeuticAreaSelector.jsx
│       │   │   ├── StudyTypeSelector.jsx
│       │   │   ├── PicoBuilder.jsx
│       │   │   ├── NoveltyAgent.jsx
│       │   │   ├── FeasibilityChecker.jsx
│       │   │   ├── PivotExplorer.jsx
│       │   │   └── GapIdentifier.jsx
│       │   ├── phase2/
│       │   │   ├── PicoRefiner.jsx
│       │   │   ├── TemplateStudyMatcher.jsx
│       │   │   ├── IndexEventBuilder.jsx
│       │   │   ├── ConfounderClassifier.jsx
│       │   │   ├── CohortDefinitionBuilder.jsx
│       │   │   └── MentorCheckpoint.jsx
│       │   ├── phase3/
│       │   │   ├── BackgroundWriter.jsx
│       │   │   ├── MethodsWriter.jsx
│       │   │   ├── LimitationsGenerator.jsx
│       │   │   ├── RubricGrader.jsx
│       │   │   ├── ProposalAssembler.jsx
│       │   │   └── BroaderImpactWriter.jsx
│       │   └── phase4/
│       │       ├── CohortVisualizer.jsx
│       │       ├── QueryBuilderGuide.jsx
│       │       ├── TemporalMapper.jsx
│       │       └── AnalysisChecklist.jsx
│       └── shared/
│           ├── BinaryBadge.jsx
│           ├── ProsCons.jsx
│           ├── PhaseGate.jsx
│           ├── ToolGate.jsx
│           ├── MeasurabilityMatrix.jsx
│           └── CodeChip.jsx
├── templates/
│   └── WORKFLOW_USAGE_TEMPLATE.md    ← keep
├── docs/                             ← keep all existing docs
├── .env.example                      ← extend with new vars
├── package.json                      ← extend
├── tailwind.config.js                ← NEW
└── vite.config.js                    ← extend for Tailwind
```

---

## 12. Build Order (for Cursor)

Build in this order. Each phase should be independently runnable.

**Phase A — Shell (no agents yet)**
1. Install Tailwind, configure `vite.config.js`
2. Set up CSS variables in `index.css`
3. Build `App.jsx` three-column layout with `TopBar`, `LeftNav`, `RightPanel`
4. Wire up `ProposalContext` with full state schema
5. Build phase-aware `LeftNav` with expand/collapse per phase and tool-level status tracking
6. Build `StudyTypeSelector` with six cards (TTE highlighted, others stubbed)
7. Build `useVersioning.js` with localStorage snapshot logic
8. Build `RightPanel` with Versions tab + Artifacts tab (stub)

**Phase B — Phase 1 tools (with agents)**
1. Build `llmClient.js`
2. Build `TherapeuticAreaSelector` (no agent)
3. Build `PicoBuilder` + `picoAgent.js`
4. Build `NoveltyAgent` + `noveltyAgent.js`
5. Build `FeasibilityChecker` + `feasibilityAgent.js`
6. Build `PivotExplorer` + `pivotAgent.js`
7. Build `GapIdentifier` (no agent — editable textarea + regenerate button)

**Phase C — Phase 2 tools (with agents)**
1. Build `PicoRefiner` (no agent — structured edit of Phase 1 PICO)
2. Build `TemplateStudyMatcher` + `templateAgent.js`
3. Build `IndexEventBuilder` (no agent — structured form)
4. Build `ConfounderClassifier` + `confounderAgent.js`
5. Build `CohortDefinitionBuilder` + `cohortAgent.js` + `codeAgent.js`
6. Build `MentorCheckpoint` (blocking gate, PDF export of 1-page summary)

**Phase D — Phase 3 tools (with agents)**
1. Build `BackgroundWriter` + `proposalAgent.js` (background endpoint)
2. Build `MethodsWriter` + `proposalAgent.js` (methods endpoint)
3. Build `MeasurabilityMatrix` + `measurabilityAgent.js` + `LimitationsGenerator`
4. Build `RubricGrader` + `rubricAgent.js` + `BinaryBadge.jsx`
5. Build `ProposalAssembler` + `ProsCons.jsx`
6. Wire PDF export to Assembler download button

**Phase E — Phase 4 tools + polish**
1. Build `CohortVisualizer` + `diagramAgent.js` (SVG renderer)
2. Build `QueryBuilderGuide` + `codeAgent.js` (reuse)
3. Build `TemporalMapper` (no agent — visual timeline from Phase 2 data)
4. Build `AnalysisChecklist` (no agent — checklist from design template)
5. `BroaderImpactWriter` + `proposalAgent.js` (broaderimpact endpoint)
6. Hands-off mode button logic
7. Artifacts tab: PDF / JSON / MD / PNG downloads
8. Gate logic (`PhaseGate`, `ToolGate`) across all phases

---

## 13. Key Design Constraints for Cursor

- Do not use any mock or hardcoded proposal text in production paths. All content goes through the LLM.
- Do not generate or display fabricated patient counts as real data. No live TriNetX integration is available. The feasibility agent returns LLM-estimated ranges only, and cohort diagrams use placeholder n=yyy,yyy values.
- The rubric grader must use `"yes"` / `"no"` strings only. No numeric scores anywhere in the app.
- Auto-fail rubric criteria must render with distinct visual treatment and block Phase 4 regardless of total score.
- The ProsCons dropdown must store dismissed concerns in state so they are visible (crossed-out) even after dismissal.
- Version snapshots must be deep copies of the entire `proposalState` object.
- All agent prompts live as named constants in each agent file (not inline strings in routes).
- The left nav is the only navigation mechanism. No tabs, breadcrumbs, or routing library needed.
- Pivot Explorer (Tool 1.6) is optional and skippable but must be re-accessible from the novelty result at any time.
- Broader Impact Writer (Tool 3.6) is optional. All other tools are required.
- Mentor Checkpoint (Tool 2.6) is a hard blocking gate. No workaround. Hands-off mode still requires mentor acknowledgment.
- Measurability matrix appears in both Phase 2 (lightweight, embedded in cohort builder) and Phase 3 (full audit). Share the `MeasurabilityMatrix` component.

---

## 14. Reference Links

- Starter repo: https://github.com/FYYFU/CS222-Spring-Final-Project
- UCR TriNetX portal: https://sites.google.com/ucr.edu/scholarly-activities-portal/home
- NSF GRFP guidance: https://mitcommlab.mit.edu/broad/commkit/nsf-research-proposal/
- TriNetX platform: https://trinetx.com/solutions/live-platform/
- RULERS rubric paper: https://arxiv.org/abs/2601.08654v1
- Palchuk citation: Palchuk MB et al. An inadvertent real-world test of the impact of federated electronic health records research using the TriNetX network. JAMIA Open. 2023.
- DNHSR: UCR IRB determination #30442 (non-human subjects research)
