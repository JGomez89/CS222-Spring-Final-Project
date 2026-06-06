# Research Proposal App — UI Design Reference

A comprehensive design specification extracted from the pipeline HTML, screenshots, and supporting materials. Use this document as the single source of truth when building out new screens, components, or phases.

---

## 1. Design Philosophy

The UI is **clinical-tool utilitarian** — dense but scannable, information-forward, and workflow-oriented. It does not chase decorative complexity. Every visual decision is in service of moving a medical student through a multi-step research pipeline without cognitive overload. Think: a well-designed EMR sidebar meets a modern SaaS task tool.

Key principles:
- Compact vertical rhythm (tight padding, small font sizes)
- Color used exclusively to **encode phase identity** — not for decoration
- Semantic badge/tag system communicates gate type and tool status at a glance
- Dark mode is a first-class concern, with full alternate palette defined

---

## 2. Color System

### Phase Identity Colors (the core palette)
Each of the four pipeline phases owns a distinct hue. Colors appear on: tab backgrounds, icon wells, SVG nodes, and tag badges.

| Phase | Name | Light BG | Light Text/Icon | Dark BG | Dark Text/Icon |
|-------|------|----------|-----------------|---------|----------------|
| 01 – Find Idea | Teal/Mint | `#E1F5EE` | `#085041` (label) / `#0F6E56` (sub) | `#04342C` | `#9FE1CB` / `#5DCAA5` |
| 02 – Build/Iterate | Violet/Purple | `#EEEDFE` | `#26215C` / `#534AB7` | `#26215C` | `#CECBF6` / `#AFA9EC` |
| 03 – Build Proposal | Amber/Gold | `#FAEEDA` | `#412402` / `#854F0B` | `#412402` | `#FAC775` / `#EF9F27` |
| 04 – TriNetX Builder | Sage/Green | `#EAF3DE` | `#173404` / `#3B6D11` | `#173404` | `#C0DD97` / `#97C459` |

### Semantic / Neutral Colors
All pulled from CSS design-system variables — never hardcoded grays:

| Token | Usage |
|-------|-------|
| `var(--color-background-primary)` | Card/panel backgrounds |
| `var(--color-background-secondary)` | Tab bar background, input/IO blocks, footer bar |
| `var(--color-border-tertiary)` | All borders (cards, tabs, input bars) — very subtle, `0.5px` |
| `var(--color-border-secondary)` | Pipeline connector arrows |
| `var(--color-text-primary)` | Headings, card titles |
| `var(--color-text-secondary)` | Body copy, descriptions |
| `var(--color-text-tertiary)` | Labels, uppercase micro-text, arrow icons |
| `var(--font-sans)` | All typography |
| `var(--border-radius-lg)` | Tab nav container |
| `var(--border-radius-md)` | Cards, IO blocks, footer bar |

### Badge/Tag Color Tokens
Tags use semantic background/text pairs from the design system:

| Tag Variant | CSS Classes | Semantic Meaning |
|-------------|-------------|-----------------|
| Red (Required/Gate) | `tag-r` → `--color-background-success` / `--color-text-success` | Required gate or entry point |
| Blue (AI/Live) | `tag-a` → `--color-background-info` / `--color-text-info` | AI-assisted or live search |
| Amber (Warning/Loop) | `tag-g` → `--color-background-warning` / `--color-text-warning` | Returns to earlier phase |
| Red/Danger (Unique) | `tag-n` → `--color-background-danger` / `--color-text-danger` | TriNetX-unique or Novak method |

---

## 3. Typography

All text uses `var(--font-sans)` — the host design system's sans-serif. No custom font loading. Sizes are intentionally compact:

| Element | Size | Weight | Color Token | Notes |
|---------|------|--------|-------------|-------|
| Tab label (phase number) | 14px | 500 | `--color-text-primary` (inactive) / phase color (active) | `.tn` class |
| Tab sublabel | 10px | 400 | `--color-text-secondary` / phase sub-color | `.tt` class; letter-spacing: 0.03em |
| Phase heading (h3) | 15px | 500 | `--color-text-primary` | Inside `.pht` |
| Phase description | 12px | 400 | `--color-text-secondary` | Line-height: 1.55 |
| IO block header | 10px | 500 | `--color-text-tertiary` | ALL CAPS, letter-spacing: 0.07em |
| IO block item | 11px | 400 | `--color-text-secondary` | Line-height: 1.4 |
| Card title | 12px | 500 | `--color-text-primary` | `.tn2`, padding-top: 2px, line-height: 1.3 |
| Card body | 11px | 400 | `--color-text-secondary` | `.tb`, line-height: 1.5 |
| Pill text | 10px | 400 | `--color-text-secondary` | Inside `.pill` |
| Badge/Tag text | 10px | 500 | Phase semantic token | Inside `.tag` |
| Footer bar labels | 9px | 500 | `--color-text-tertiary` | ALL CAPS, letter-spacing: 0.07em |
| Footer bar values | 11px | 400 | `--color-text-secondary` | `.fl` / `.fr` |
| SVG node number | ~14px | bold | Phase fill color | `.th` SVG text class |
| SVG node label | ~12px | normal | Phase fill color | `.ts` SVG text class |
| SVG feedback label | 11px | normal | `--color-text-tertiary` | Dashed arc labels |

---

## 4. Layout Structure

### Overall Page Wrapper
- Class `.w` — `font-family: var(--font-sans)`, `padding: 0.75rem 0`
- Single-column, full-width layout; no max-width constraint in the component itself

### Pipeline SVG Diagram (top of page)
- Full-width SVG, `viewBox="0 0 680 100"`, height scales proportionally
- Four colored rectangular nodes (`rx="8"`, `stroke-width="0.5"`) in a horizontal row
- Nodes separated by arrow connectors (solid lines with arrowhead markers)
- Feedback loops rendered as **dashed arcs** below the node row (`stroke-dasharray="4 3"`)
  - "Pivot" arc: Phase 02 → Phase 01
  - "Rubric fail" arc: Phase 03 → Phase 02
- Nodes are clickable (`onclick="sp(n)"`)
- Arrow marker: custom `<marker id="farr">` — open chevron, `stroke-width: 1.5`, rounded caps/joins

### Tab Navigation Bar
- Flex row, `border-radius: var(--border-radius-lg)`, `overflow: hidden`
- `border: 0.5px solid var(--color-border-tertiary)` on container
- Each tab: `flex: 1`, `border-right: 0.5px solid var(--color-border-tertiary)`, last child no border
- Active tab gets phase-specific background color (light or dark mode variant)
- Inactive tabs: `var(--color-background-secondary)` background
- Tab content: two `<span>` stacked — number (`.tn`) and label (`.tt`)

### Phase Panel (content area)
- One panel visible at a time (`display: none` / `display: block` toggle)
- Structure per panel (top to bottom):
  1. **Phase Header** — icon well + title + description
  2. **IO Bar** — inputs and outputs side by side
  3. **Tool Card Grid** — 2-column grid of feature cards
  4. **Footer Flow Bar** — entry → arrow → exit summary

### Phase Header (`.ph`)
- Flex row, `gap: 10px`, `align-items: flex-start`
- **Icon well** (`.phi`): 36×36px, `border-radius: 8px`, phase-colored background + icon
- **Text block** (`.pht`): h3 (15px/500) + p (12px, secondary color)

### IO Bar (`.iobar`)
- Flex row, `gap: 7px`
- Two equal-width panels (`.iob`), each with:
  - Phase-labeled header (10px caps, icon + text)
  - Bullet list of items (11px, secondary color, `margin-bottom: 0.16rem`)
  - `border: 0.5px`, `border-radius: var(--border-radius-md)`, secondary background

### Tool Card Grid (`.tg`)
- CSS grid: `grid-template-columns: minmax(0, 1fr) minmax(0, 1fr)`
- `gap: 7px`, fills to 6–7 cards per phase
- Each card (`.tc`): primary background, `border: 0.5px`, `border-radius: var(--border-radius-md)`, `padding: 0.75rem 0.85rem`

### Tool Card Anatomy (`.tc`)
1. **Card Header** (`.tch`): flex row, `gap: 6px`
   - **Icon well** (`.tiw`): 22×22px, `border-radius: 5px`, phase-colored bg + 12px icon
   - **Card title** (`.tn2`): 12px/500
2. **Card body** (`.tb`): 11px description, line-height 1.5
3. **Pills row** (`.pills`, optional): horizontal wrap of category pills
4. **Tags row** (`.tr`): horizontal wrap of status badges

### Footer Flow Bar (`.fbar`)
- Flex row, `gap: 7px`, `align-items: center`
- Secondary background, `border: 0.5px`, `border-radius: var(--border-radius-md)`, `padding: 0.7rem 0.9rem`
- Left text (`.fl`): 9px caps label above 11px value
- Center: right-arrow icon (`--color-text-tertiary`, 13px)
- Right text (`.fr`): same structure, `text-align: right`

---

## 5. Component Inventory

### Tabs
- Segmented control style (not underline tabs)
- Phase-colored active state, neutral inactive
- Contains numeric label + descriptive sublabel

### Phase Header Block
- Icon + heading + description trio
- Icon wells are 36px (large, phase header) or 22px (small, card)

### IO Bar Panels
- Two-column input/output summary with labeled headers and item lists
- Visually identical left/right, differentiated only by label content

### Tool Cards
- 2-up grid layout
- Icon + title + description + optional pills + required tags
- Cards are informational, not interactive (in current spec)

### Pill Tags (`.pill`)
- Rounded, 10px, secondary background/border
- Used for domain examples (therapeutic areas, study types)
- No color — purely neutral

### Status Badges (`.tag`)
- 10px/500, `border-radius: 8px`, `padding: 1px 6px`
- Four semantic variants: green (required), blue (AI), amber (returns), red (unique)
- Always in a `.tr` flex-wrap row at card bottom

### Footer Flow Bar
- Horizontally spans full width
- Three zones: from-label, arrow, to-label
- Communicates handoff between phases

### SVG Pipeline Diagram
- Decorative + interactive
- Nodes double as navigation triggers
- Feedback arcs below baseline with dashed stroke

### Cohort Flowcharts (reference images)
- CONSORT-style black-bordered rectangular boxes
- Plain black text on white background
- Top-down flow with branching for experimental vs. control groups
- Nodes: Network → Inclusion → Exclusion branch → Total pool → Exp/Control split → PSM → Outcomes → Stats summary box
- Stats summary box (bold borders) contains: Risk Difference, Z-score, p-value, Risk Ratio, Odds Ratio

### TriNetX Platform UI (reference — not built, but informs data model)
- Left sidebar: navigation links (Query Builder, Cohorts, Characteristics, etc.)
- Main panel: cohort query builder with MUST HAVE / CANNOT HAVE two-column layout
- Right sidebar: saved cohort list with patient counts and HCO counts
- Term rows: coding system tag (ATC/RxNorm/ICD-10-CM) + code + label + patient count
- Boolean OR chips between rows
- Relationship constraint shown as teal hyperlink-style text below a group

---

## 6. Spacing & Sizing Tokens

| Property | Value |
|----------|-------|
| Page wrapper padding | `0.75rem 0` |
| Tab padding | `0.55rem 0.2rem` |
| Phase header gap | `10px` |
| IO/card gap | `7px` |
| IO block padding | `0.6rem 0.8rem` |
| IO item margin-bottom | `0.16rem` |
| Card padding | `0.75rem 0.85rem` |
| Card header gap | `6px` |
| Card body to header gap | `~0.3rem` |
| Tag row margin-top | `0.35rem` |
| Pill gap | `3px` |
| Tag gap | `3px` |
| Footer bar padding | `0.7rem 0.9rem` |
| Footer bar gap | `7px` |
| Tab nav margin-bottom | `1.1rem` |
| IO bar margin-bottom | `1rem` |
| Card grid margin-bottom | `1rem` |
| Phase header margin-bottom | `1rem` |
| Large icon well | 36×36px, `border-radius: 8px` |
| Small icon well | 22×22px, `border-radius: 5px` |
| Card border-radius | `var(--border-radius-md)` |
| Tab nav border-radius | `var(--border-radius-lg)` |
| All borders | `0.5px solid` |

---

## 7. Iconography

- Icon library: **Tabler Icons** (`ti ti-*` class pattern)
- Used in: phase header icon wells, IO block headers, card icon wells, footer bar arrow
- Icon sizes:
  - Phase header icon well: `font-size: 18px`
  - Small card icon well: `font-size: 12px`
  - IO block header: `font-size: 11px`
  - Footer arrow: `font-size: 13px`
- All icons carry `aria-hidden="true"` — decorative only

### Icon → Phase Mapping
| Phase | Icon | Class |
|-------|------|-------|
| 01 Find Idea | Lightbulb | `ti-bulb` |
| 02 Build/Iterate | Refresh/cycle | `ti-refresh` |
| 03 Build Proposal | File text | `ti-file-text` |
| 04 TriNetX Builder | Database | `ti-database` |

### Icon → Tool Card Mapping (selected)
| Tool | Icon |
|------|------|
| Therapeutic area selector | `ti-list` |
| Study type selector | `ti-layout-grid` |
| PICO builder | `ti-target` |
| Novelty agent | `ti-search` |
| Pivot feature | `ti-arrows-exchange` |
| Feasibility checker | `ti-users` |
| Gap identifier | `ti-book` |
| PICO refiner | `ti-pencil` |
| Template study matcher | `ti-file-search` |
| Index event + time | `ti-calendar` |
| Confounder classifier | `ti-adjustments` |
| Cohort definition | `ti-users-group` |
| Mentor checkpoint | `ti-user-check` |
| Background writer | `ti-writing` |
| Methods writer | `ti-tool` |
| Limitations generator | `ti-alert-circle` |
| Rubric grader | `ti-check-list` |
| Proposal assembler | `ti-file-download` |
| Broader impact | `ti-globe` |
| Cohort visualizer | `ti-chart-dots` |
| Query builder guide | `ti-code` |
| Temporal mapper | `ti-clock` |
| Analysis plan checklist | `ti-check` |
| IO: Inputs | `ti-login` |
| IO: Outputs | `ti-logout` |
| Footer arrow | `ti-arrow-right` |

---

## 8. Interaction Model

- **Tab switching**: `sp(n)` function — removes `active` from all tabs/panels, adds to target
- **SVG node clicking**: calls same `sp(n)` — diagram is interactive navigation
- **No animations** in current spec (pure class toggle)
- **Feedback loops** are visual-only in the diagram (dashed arcs) — not interactive
- Cards are **read-only** in current spec; no expand/collapse

---

## 9. Accessibility Notes

- SVG has `role="img"`, `<title>`, and `<desc>` for screen reader description
- Tab nav uses `role="tablist"` on container
- All icons use `aria-hidden="true"`
- Phase panel visibility via `display: none/block` (not `visibility` or `opacity`) — screen readers skip hidden panels
- Heading hierarchy: `h3` for phase titles inside panels

---

## 10. Dark Mode

All colors fully inverted via `@media (prefers-color-scheme: dark)`. The four phase hues shift to their deep/saturated dark variants (listed in §2). Neutral tokens (`--color-background-*`, `--color-text-*`, `--color-border-*`) adapt automatically via the host design system. No additional dark-mode overrides needed beyond the phase-specific color classes.

---

## 11. Cohort Diagram Visual Language (for Phase 4 output)

Based on the reference images provided:

- **Style**: Clean black-and-white, no color — publication-ready
- **Box style**: Rectangular, thin black border, white fill, centered text
- **Font**: Serif or neutral sans, small size (~10–11pt equivalent)
- **Bold borders** on summary/outcome boxes at the bottom
- **Flow direction**: Strictly top-to-bottom
- **Branching**: Horizontal splits for Experimental Group vs. Control Group
- **Exclusion boxes**: Offset to the right with right-facing arrow from main flow
- **PSM box**: Centered between Exp and Control columns, connected by arrows from both
- **Bottom stats box** contains: Risk Difference (95% CI), Z-score, p-value, Risk Ratio, Odds Ratio — bold label + value pairs
- **n= notation**: All boxes include patient counts as `(n=yyy,yyy,yyy)`
- **Multi-study layout**: Side-by-side repetition of the one-study pattern for 2- and 3-study comparisons

---

## 12. Data Density Philosophy

This UI is intentionally **information-dense at small scale**:
- Font sizes top out at 15px (phase h3); most content at 10–12px
- Cards pack icon + title + 2–4 lines of body + pills + tags into ~120–140px height
- Padding is generous enough to breathe but never wasteful
- Two-column card grid maximizes horizontal real estate
- No large hero images, no decorative whitespace sections

When extending the app, maintain this compact register. If a new component feels spacious compared to existing ones, tighten it.
