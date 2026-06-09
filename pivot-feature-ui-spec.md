# Pivot Feature — UI Spec

**Product:** TriNetX Proposal Workspace  
**Location:** Phase 1 → Project Idea & Refine → Study design (`PicoBuilderWorkspace`)  
**Components:** `PicoReviewTile`, `PivotVariantStepper`, `ApplyVariantModal`  
**Version:** Current implementation (single-variant pivot)

---

## 1. Purpose

The pivot feature lets researchers explore **one AI-generated alternative** to their current PICO design. Users:

1. Mark which PICO components are **fixed (pinned)** vs **open to change**
2. Optionally describe a custom pivot direction
3. Generate a **single variant** after prior-work search
4. **Preview** diffs on the PICO grid
5. **Apply** or **discard** the variant

Pivot is intentionally **single-variant** (no carousel, no `1 / N` counter).

---

## 2. Layout & hierarchy

```
Study design (SectionTile)
├── PICO grid (2×2 on sm+, 1 col on mobile)
│   └── PicoReviewTile × 4 (P, C, I, O order)
├── Pivot panel (unified collapsible yellow tile)
└── [Optional] High-overlap hint (only when novelty fails and no candidates)
```

The pivot panel sits **below** the PICO grid.

---

## 3. Prerequisites & enablement

| Action | Requirement | Disabled hint |
|--------|-------------|---------------|
| **Suggest with AI** | Prior-work search has run (`novelty` check exists) | "Search prior work first…" |
| **Generate pivot variant** | Prior-work search + at least one unpinned axis | "Search prior work…" / "Mark at least one PICO component for pivot first" |

**Default axis state:** all components unpinned (`pinned: false`) — all are pivot targets until the user pins them.

---

## 4. Color & visual language

| Meaning | Tokens | Used on |
|---------|--------|---------|
| **Pinned / fixed** | `--tnx-blue`, `--tnx-blue-light`, 2px border | PICO tile border, letter badge, pin icon |
| **Pivot / variant** | `--tnx-yellow`, `--tnx-yellow-light`, `--tnx-yellow-dark` | Pivot panel shell, Changed badge, changed-tile border, shuffle edit accent |
| **Unselected / neutral** | `--tnx-surface`, `--tnx-border-light` | Unpinned badges, inactive controls |
| **May need review** | `--tnx-warn-bg`, `--tnx-warn-text` | Inline tile badge only — does **not** change tile outline |

### Removed from UI

- Top-level cascade sync notice ("You're pivoting Intervention…")
- `picoWarnings` banner row (including local-fallback messages)

---

## 5. PICO tiles — normal (edit) mode

Each `PicoReviewTile` shows: **letter badge · label · optional chips · controls · body text**.

### 5.1 Pin state

| State | Tile border | Letter badge | Pin button | Body |
|-------|-------------|--------------|------------|------|
| **Unpinned** | 1px grey | Grey | Grey outline | Read-only; Pencil opens editor |
| **Pinned** | 2px blue | Blue | Solid blue | Read-only; Pencil opens editor |

**Pin toggle (tile):** toggles only that component (`applyPivotToggle`).

**Cascade:** Unpinning an upstream axis (e.g. Intervention) may mark downstream pinned axes as `softPinned` → **"May need review"** badge on those tiles (badge only, no border change).

### 5.2 Edit flow (normal mode)

- **Pencil** → textarea + Save / Cancel
- Save updates live `state.pico`, clears preview index, may re-run PICO review

### 5.3 PICO reviewer

Reviewer comments appear below tiles when prior work exists — **normal mode only** (hidden during preview).

---

## 6. Pivot panel — unified collapsible tile

**Component:** `PivotVariantStepper`  
**Container:** single yellow-bordered tile (`--tnx-yellow-light` fill, `--tnx-yellow` border).

### 6.1 Collapsed (default)

| Element | Description |
|---------|-------------|
| Header | Shuffle icon (yellow-dark) + **Pivot** label + chevron |
| Preview chip | **Previewing variant** (yellow pill) when a variant is active |
| Interaction | Click header toggles expand/collapse (`MorphPanel`) |

### 6.2 Expanded body

1. **Custom pivot direction** — optional textarea (yellow border, white surface)
2. **Pin row** — master pin + P/I/C/O badges + **Suggest with AI**
3. **Generate pivot variant** — primary yellow button (warn styling if refresh needed)
4. **Generated variant** block (preview only) — see §7.3

### 6.3 Pin controls (pivot bar)

| Control | Unselected | Selected (pinned) | Action |
|---------|------------|-------------------|--------|
| **Master pin icon** | Grey outline | Solid blue | Click when active → **unpin all** axes |
| **P / I / C / O badges** | Grey 20×20 | Blue-light + blue border | Toggle **that axis only** |

Tile pins and pivot-bar pins use the same blue/grey styling.

### 6.4 Suggest with AI

- Agent badge + Sparkles; spinner while loading
- Fills custom direction textarea from project + gap context
- Yellow-outline button when enabled

### 6.5 Generate pivot variant

- Shuffle icon + label; spinner while loading
- Auto-expands panel on success
- API returns **exactly one** variant → `pivotCandidates[0]`
- Sets `activeVariantIndex` to `1` → preview on PICO grid

---

## 7. Preview mode

**Entered when:** `pivotCandidates.length > 0` and `activeVariantIndex > 0`  
**Display PICO:** variant `spec`; baseline in `pivotBaselinePico` for diffing.

### 7.1 PICO tile states in preview

| Tile type | Border | Background | Badges | Header icons | Body |
|-----------|--------|------------|--------|--------------|------|
| **Pinned, any** | 2px blue | White | Blue badge; Changed if diff | Blue pin (disabled) | Read-only |
| **Unpinned, unchanged** | 1px grey | White | Grey badge | **Pencil** | Read-only until edit |
| **Unpinned, changed** | 2px yellow | Yellow-light | **Changed** + grey badge | **Shuffle** (yellow when editing) | Read-only until Shuffle clicked |

**Rule:** Pinned blue styling wins over yellow changed styling on border/background.

### 7.2 Preview edit flow

- **Pencil** (unchanged unpinned) or **Shuffle** (changed unpinned) → textarea + Save / Cancel
- Save updates `pivotCandidates[0].spec` without exiting preview
- **Pinned + changed:** no edit icon (read-only)

### 7.3 Pivot panel in preview

- Header: **Previewing variant** chip
- **Generated variant** section:
  - Variant label + novelty (Novel / Adjacent / High overlap)
  - Specific aim
  - **Apply variation** (yellow) → confirmation modal
  - **Discard preview** → `activeVariantIndex = 0`; candidate kept until regenerate

### 7.4 Apply flow

1. **Apply variation** → `ApplyVariantModal`
2. Modal: applying clears prior work, gap, PICO reviewer results
3. **Continue** → variant spec → live PICO; clears candidates; resets intel/gap; flags research refresh

---

## 8. State diagram

```mermaid
stateDiagram-v2
  direction LR
  [*] --> Editing: Default
  Editing --> Previewing: Generate variant
  Previewing --> Editing: Discard preview
  Previewing --> Applied: Apply + confirm
  Applied --> Editing: Variant merged
  Editing --> Editing: Pin/unpin, manual edit
  Previewing --> Previewing: Edit changed fields in variant
```

---

## 9. Refresh & staleness cues

| Signal | UI treatment |
|--------|----------------|
| `pivotNeedsRefresh` | PICO grid 80% opacity (non-preview); Generate button warn colors |
| `researchNeedsRefresh` | Step 2 panel only |
| High novelty overlap | One-line warn below pivot panel if no candidates |

---

## 10. Interaction matrix

| User action | Scope | Result |
|-------------|-------|--------|
| Pin on PICO tile | Single axis | Pin/unpin; may soft-pin downstream |
| P/I/C/O in pivot bar | Single axis | Same as tile pin |
| Master pin in pivot bar | All axes | Unpin all (when any pinned) |
| Generate | — | 1 variant, auto-preview, panel expands |
| Discard preview | — | Exit preview; tiles show current design |
| Apply | — | Modal → commit variant; reset research artifacts |
| Edit in preview | Unpinned only | Updates variant spec in memory |

---

## 11. Out of scope / removed

- Multi-variant carousel (arrows, slot counter)
- Standalone generate button outside pivot tile
- Cascade sync notice banner
- `picoWarnings` banner row
- Yellow/dashed tile outline for soft-pinned alone

---

## 12. Open questions for review

1. **Pinned + changed in preview** is read-only — should those fields be editable before apply?
2. **Discard preview** keeps the candidate — should discard also clear `pivotCandidates`?
3. **Apply modal** uses blue confirm while pivot chrome is yellow — intentional or align to yellow?

---

## 13. Source files

| File | Role |
|------|------|
| `src/components/shared/PicoReviewTile.jsx` | PICO tile UI, pin/edit/preview states |
| `src/components/shared/PivotVariantStepper.jsx` | Collapsible pivot panel |
| `src/components/phases/phase1/PicoBuilderWorkspace.jsx` | Orchestration, gates, apply modal |
| `src/utils/pivotCascade.js` | Pin cascade, unpin-all, axis split for API |
| `server/agents/pivotAgent.js` | Single-variant generation |

---

## 14. Related documentation

- `pivot-feature-docs.md` — older Phase 2 Gap & Pivot documentation (superseded for Phase 1 UI by this spec)
- `right_panel_spec.md` — project intel / sanity checks panel
- `trinetx_proposal_workspace_spec.md` — full workspace specification
