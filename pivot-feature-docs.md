# TriNetX Proposal Workspace — Pivot Feature Documentation

## Where Pivot Lives

Pivot is part of the **Gap & Pivot** tool in Phase 2 (Design), implemented in `src/components/phases/phase2/GapPivotWorkspace.jsx`.

It uses a **two-panel layout**:

- **Left:** Pin/pivot PICO components, generate variants, apply a variant
- **Right:** “Research searcher” (novelty check), gap statement, prior-work list

The workflow is iterative: pivot on the left, re-run research on the right when things change.

```
[Pivot panel]                    [Research panel]
Pin/pivot P/I/C/O        -->     Search prior work
Generate variants        -->     Gap statement bullets
Use variant              -->     Ranked prior work
                                 (prior work feeds back into pivot)
```

---

## How the User Interacts With Pivot

### 1. Pin vs Pivot (P, I, C, O only)

Only four axes are toggleable: **Population, Intervention, Comparator, Outcome**.

- **Pinned** (default: P and I): value stays fixed when variants are generated
- **Unpinned / “pivot”** (default: C and O): the model may rewrite that field

Toggle via the shuffle button on each `PicoReviewTile`. Toggling marks pivot and research as stale (`pivotNeedsRefresh`, `researchNeedsRefresh`, `picoReviewStale`).

**Timeframe (T)** exists in global `pico` and in the agent `spec`, but there is **no timeframe toggle** in the Gap & Pivot UI.

### 2. Generate Pivot Variants

Clicking **Generate pivot variants** calls `POST /api/pivot/generate` with:

```json
{
  "pico": {
    "population": "...",
    "exposure": "...",
    "comparator": "...",
    "outcome": "...",
    "timeframe": "..."
  },
  "pinnedAxes": ["population", "exposure"],
  "pivotAxes": ["comparator", "outcome"],
  "priorWork": [],
  "studyType": "tte"
}
```

(`priorWork` comes from the last novelty search.)

### 3. Apply a Variant

**Use this variant** updates `state.pico` with `variant.spec`, then **clears** novelty/gap/review state:

- `noveltyResult` → empty
- `gap` → empty
- `picoReview` → null

User must run **Search prior work** again on the right.

---

## What Context the Pivot Model Gets

### Included in the LLM payload

`server/agents/pivotAgent.js` sends one JSON user message:

| Field | Content |
|--------|---------|
| `pico` | All five strings: population, exposure, comparator, outcome, timeframe |
| `pinnedAxes` | Keys to copy verbatim from current PICO |
| `pivotAxes` | Keys the model may rewrite |
| `priorWork` | Full array from last **Search prior work** |
| `studyType` | Study type id (e.g. `tte`) |

Each `priorWork` item may include: `title`, `year`, `pmid`, `summary`, `closeness`, `relevanceRank`, `relevanceScore`, `relevanceRationale`.

### NOT sent to the pivot agent

| Missing context | Where it exists |
|-----------------|-----------------|
| Structured gap (`clinicalImportance`, `priorKnowledge`, `remainingGap`) | Right panel / `state.gap` |
| `rawIdea` | PICO phase |
| `therapeuticArea` | PICO phase (novelty gets this; pivot does not) |
| `picoReview` (ok/warn/block per field) | “Review PICO focus” |
| `noveltyFlag` (high/adjacent/novel) | After search only |
| Design template details | Only `studyType` id is sent |
| Cohort/methods state | Later phases |

Overlap reduction is driven mainly by **`priorWork` summaries**, not gap bullets. The gap affects pivot only after novelty search populates `priorWork`.

---

## How Pivot Generates (Mechanism)

### API path

`POST /api/pivot/generate` → `generatePivotVariants` → `callLLM` (Gemini when configured)

### System prompt rules

The model must:

- Return **3–4 variants** as strict JSON
- Write **full sentence-level P, I, C, O** (no placeholders)
- **Copy pinned axes verbatim** from input `pico`
- **Rewrite only `pivotAxes`** with concrete, EHR-measurable alternatives that **reduce overlap with `priorWork`**
- Optionally update **timeframe** when it helps differentiate
- **Not fabricate cohort sizes**

### Post-processing (`normalizeVariant`)

After LLM or fallback:

- Merges `variant.spec` onto current `pico`
- **Re-applies pinned values** from original PICO (server-side)
- Normalizes `noveltyFlag` to `novel` | `adjacent` | `high`
- Defaults `measurabilityFlags` to `['Partial']` if missing
- Attaches `pivotAxes` to each variant

### Fallback when LLM fails or is unavailable

`buildFallbackVariants` produces **3 template variants** without API:

1. **Refined {primaryPivot}** — elaborates first unpinned axis with EHR phrasing
2. **Combined {primary} + {secondary} pivot** — adjusts two axes
3. **Extended observation window** — changes timeframe (+ outcome if outcome is pivoted)

Fallback text is generic (enrollment windows, landmark periods, follow-up), not tied to real prior papers.

---

## What Each Variant Contains

| Field | Meaning |
|--------|---------|
| `id` | e.g. `v1`, `v2` |
| `label` | Short title in UI |
| `spec` | Full PICO (5 fields) — applied to `state.pico` on “Use” |
| `noveltyFlag` | `novel` / `adjacent` / `high` (display only) |
| `measurabilityFlags` | e.g. `Capturable`, `Partial`, `Poor` (display only) |
| `rationale` | One-line explanation |
| `pivotAxes` | Which axes were unpinned when generated |

`PivotVariantCard` highlights **changed** P/I/C/O vs current PICO. It does **not** show timeframe changes even if `spec.timeframe` changed.

---

## Related Features (Not Pivot Generation)

### Search prior work (novelty)

- **Endpoint:** `POST /api/novelty/check`
- **Input:** `pico`, `studyType`, `therapeuticArea`, `rawIdea`
- **Output:** ranked `priorWork`, structured `gap`, `noveltyFlag`
- **Note:** LLM-based; no live PubMed API in current code. Pivot only consumes `priorWork`.

### Review PICO focus

- **Endpoint:** `POST /api/pico/review`
- **Input:** `pico`, **`gap`**, `studyType`, `rawIdea`, `priorWork`
- **Output:** per-field `ok` / `warn` / `block`, suggestions, compound-aim flag
- **Note:** Uses gap statement; pivot generation does not.

---

## What Pivot Does NOT Generate

| Not generated | Notes |
|---------------|--------|
| New prior-work search | User re-runs “Search prior work” after applying variant |
| Updated gap statement | Cleared on apply; gap only from novelty agent |
| ICD/RxNorm/CPT codes | No code suggestions |
| Cohort definitions | No inclusion/exclusion, washout, index event |
| Measurability assessments | Only coarse flags on variants, not real matrix |
| Cohort size / feasibility | Explicitly forbidden in prompt |
| Proposal / methods text | Later proposal tools |
| Rubric grades | Separate rubric step |
| PubMed verification | PMIDs are model-generated unless real retrieval is added |
| Automatic pivot | High overlap only shows a suggestion banner |

---

## Default Starting State

From `ProposalContext.jsx`:

- **Pinned:** population, exposure, timeframe
- **Unpinned (pivot):** comparator, outcome

First “Generate pivot variants” typically rewrites **C and O** while keeping P and I fixed. If the user has not searched yet, `priorWork` is `[]` and the model has weaker overlap signal.

---

## Key Source Files

| File | Role |
|------|------|
| `src/components/phases/phase2/GapPivotWorkspace.jsx` | UI orchestration |
| `src/components/shared/PivotVariantCard.jsx` | Variant display |
| `src/components/shared/PicoReviewTile.jsx` | Pin/pivot tiles |
| `server/agents/pivotAgent.js` | LLM prompt + fallback |
| `server/agents/noveltyAgent.js` | Prior work + gap (feeds pivot) |
| `server/agents/picoReviewAgent.js` | Gap-aligned PICO review (separate) |
| `server/index.js` | `POST /api/pivot/generate` |

---

## Summary

Pivot is a **PICO rewrite assistant** using **current PICO + pin/pivot choices + study type + prior-work list** to propose 3–4 alternative study framings. It does **not** read the gap narrative, raw idea, or therapeutic area directly. Run **Search prior work** and **Review PICO focus** separately on the right panel after pivoting.
