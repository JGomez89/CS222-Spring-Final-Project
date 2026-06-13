# Research Proposal App — UI Design Reference

A design specification for the TriNetX Proposal Generator. Use this document as the single source of truth when building new screens, components, or agent interaction surfaces.

---

## 1. Design Philosophy

The UI is **clinical-tool utilitarian** — dense but scannable, information-forward, and workflow-oriented. It does not chase decorative complexity. Every visual decision is in service of moving a medical student through a research pipeline without cognitive overload. Think: a well-designed EMR sidebar meets a modern SaaS task tool.

Key principles:
- Compact vertical rhythm (tight padding, small font sizes)
- Color used exclusively to **encode screen identity** — not for decoration
- Semantic badge/tag system communicates status and gate type at a glance
- Dark mode is a first-class concern, with full alternate palette defined
- No large hero images, no decorative whitespace sections

---

## 2. Color System

### Screen Identity Colors (the core palette)

Each screen owns a distinct hue. Colors appear on: active state indicators, icon wells, and status badges.

| Screen | Name | Light BG | Light Text/Icon | Dark BG | Dark Text/Icon |
|--------|------|----------|-----------------|---------|----------------|
| Screen 1 — Idea & PICO | Teal/Mint | `#E1F5EE` | `#085041` (label) / `#0F6E56` (sub) | `#04342C` | `#9FE1CB` / `#5DCAA5` |
| Screen 2 — Proposal Studio | Amber/Gold | `#FAEEDA` | `#412402` (label) / `#854F0B` (sub) | `#412402` | `#FAC775` / `#EF9F27` |

### Semantic / Neutral Colors

All pulled from CSS design-system variables — never hardcoded grays:

| Token | Usage |
|-------|-------|
| `var(--color-background-primary)` | Card/panel backgrounds |
| `var(--color-background-secondary)` | Input blocks, section backgrounds, toolbar areas |
| `var(--color-border-tertiary)` | All borders (cards, inputs, containers) — very subtle, `0.5px` |
| `var(--color-border-secondary)` | Connector lines, dividers |
| `var(--color-text-primary)` | Headings, labels, card titles |
| `var(--color-text-secondary)` | Body copy, descriptions, field values |
| `var(--color-text-tertiary)` | Micro-labels, uppercase section headers, icon decorations |
| `var(--font-sans)` | All typography |
| `var(--border-radius-lg)` | Container-level rounding (toolbars, nav elements) |
| `var(--border-radius-md)` | Cards, input blocks, panels |

### Badge/Tag Color Tokens

Tags use semantic background/text pairs from the design system:

| Tag Variant | Semantic Meaning | Usage |
|-------------|-----------------|-------|
| Green (Required/Gate) | Required gate or entry point | Blocking steps, required fields |
| Blue (AI/Live) | AI-assisted or live agent call | Agent-driven outputs, live searches |
| Amber (Warning/Loop) | Warning state or revision needed | Saturation warnings, revision feedback |
| Red/Danger (Error) | Hard failure or blocking error | Auto-fail criteria, validation errors |

---

## 3. Typography

All text uses `var(--font-sans)`. No custom font loading. Sizes are intentionally compact:

| Element | Size | Weight | Color Token | Notes |
|---------|------|--------|-------------|-------|
| Screen heading (h2) | 16px | 600 | `--color-text-primary` | Top-level screen title |
| Section heading (h3) | 15px | 500 | `--color-text-primary` | Panel/section titles |
| Section description | 12px | 400 | `--color-text-secondary` | Line-height: 1.55 |
| Block header label | 10px | 500 | `--color-text-tertiary` | ALL CAPS, letter-spacing: 0.07em |
| Block item / body copy | 11px | 400 | `--color-text-secondary` | Line-height: 1.4–1.5 |
| Card title | 12px | 500 | `--color-text-primary` | Line-height: 1.3 |
| Card body | 11px | 400 | `--color-text-secondary` | Line-height: 1.5 |
| Badge/Tag text | 10px | 500 | Semantic token | `border-radius: 8px`, `padding: 1px 6px` |
| Micro-label | 9px | 500 | `--color-text-tertiary` | ALL CAPS, letter-spacing: 0.07em |
| Field value | 11px | 400 | `--color-text-secondary` | Inside input/output blocks |

---

## 4. Layout Structure

### Overall Page Wrapper
- `font-family: var(--font-sans)`, `padding: 0.75rem 0`
- Single-column, full-width layout within the app container
- No max-width constraint in components themselves

### Two-Screen Layout
The app renders one screen at a time via a `currentScreen` state toggle. No URL routing. No animations on transition — direct display swap.

- **Screen 1 (Idea & PICO):** Single-column, vertically stacked sections. Input at top, PICO fields in middle, validation result at bottom.
- **Screen 2 (Proposal Studio):** Two-column split. Proposal text left, rubric panel right. Fixed proportions: ~60% left / ~40% right.

### Section Header Block
- Flex row, `gap: 10px`, `align-items: flex-start`
- **Icon well** (large): 36×36px, `border-radius: 8px`, screen-colored background + icon at 18px
- **Text block**: h3 (15px/500) + description (12px, secondary color)

### Content Cards
- Primary background, `border: 0.5px solid var(--color-border-tertiary)`, `border-radius: var(--border-radius-md)`, `padding: 0.75rem 0.85rem`
- **Card header**: flex row, `gap: 6px` — small icon well (22×22px, `border-radius: 5px`) + title (12px/500)
- **Card body**: 11px description, `line-height: 1.5`
- **Tags row**: horizontal flex-wrap at card bottom, `margin-top: 0.35rem`

### Input / Output Blocks
- `border: 0.5px`, `border-radius: var(--border-radius-md)`, secondary background
- `padding: 0.6rem 0.8rem`
- Header: 10px ALL CAPS label with icon, `--color-text-tertiary`
- Items: 11px, secondary color, `margin-bottom: 0.16rem`

### Status / Action Bar
- Full-width horizontal bar at bottom of a section or screen
- Secondary background, `border: 0.5px`, `border-radius: var(--border-radius-md)`, `padding: 0.7rem 0.9rem`
- Flex row: left label zone → center action/icon → right label zone
- Left/right labels: 9px ALL CAPS micro-label above 11px value text

---

## 5. Component Patterns

### Section Header Block
- Icon well + heading + description trio
- Large icon wells (36px) for screen-level headers
- Small icon wells (22px) for card-level headers
- Icon well color matches the active screen identity color

### Content Cards
- 2-column grid layout where multiple cards appear
- Icon + title + description + optional tags
- Cards may be informational or interactive depending on context
- Border: `0.5px solid var(--color-border-tertiary)`

### Status Badges
- 10px/500, `border-radius: 8px`, `padding: 1px 6px`
- Four semantic variants: green (required/gate), blue (AI), amber (warning), red (error/fail)
- Always in a flex-wrap row

### Pill Tags
- Rounded, 10px, secondary background + border
- Used for categorical labels and example values
- No color — purely neutral
- `gap: 3px` between pills

### Input Fields
- Standard form inputs with `border: 0.5px solid var(--color-border-tertiary)`
- `border-radius: var(--border-radius-md)`
- Label: 10px ALL CAPS above the input
- Secondary background on focus state

### Loading / Agent State Indicator
- Inline within the component triggering the agent call
- Text-based status: "Searching PubMed…", "Generating proposal…", "Grading…"
- 10–11px, `--color-text-tertiary`
- No full-screen loaders or modal overlays

---

## 6. Spacing & Sizing Tokens

| Property | Value |
|----------|-------|
| Page wrapper padding | `0.75rem 0` |
| Section gap (vertical between sections) | `1rem` |
| Card grid gap | `7px` |
| Input/block gap | `7px` |
| Input block padding | `0.6rem 0.8rem` |
| Input item margin-bottom | `0.16rem` |
| Card padding | `0.75rem 0.85rem` |
| Card header gap | `6px` |
| Card body to header gap | `~0.3rem` |
| Tag row margin-top | `0.35rem` |
| Pill/tag gap | `3px` |
| Status bar padding | `0.7rem 0.9rem` |
| Status bar gap | `7px` |
| Large icon well | 36×36px, `border-radius: 8px` |
| Small icon well | 22×22px, `border-radius: 5px` |
| Card border-radius | `var(--border-radius-md)` |
| Container border-radius | `var(--border-radius-lg)` |
| All borders | `0.5px solid` |

---

## 7. Iconography

- Icon library: **Tabler Icons** (`ti ti-*` class pattern)
- All icons carry `aria-hidden="true"` — decorative only

### Icon Sizes
| Context | Size |
|---------|------|
| Large icon well (section header) | 18px |
| Small icon well (card) | 12px |
| Inline block header icon | 11px |
| Action/navigation arrow | 13px |

### Icon → Feature Mapping

| Feature | Icon |
|---------|------|
| Idea input / research concept | `ti-bulb` |
| PICO builder | `ti-target` |
| Study type | `ti-layout-grid` |
| Novelty / literature search | `ti-search` |
| Gap identifier | `ti-book` |
| Proposal generation | `ti-file-text` |
| Rubric grader | `ti-check-list` |
| Revision suggestion | `ti-edit` |
| Export / download | `ti-file-download` |
| Inputs label | `ti-login` |
| Outputs label | `ti-logout` |
| Forward arrow / advance | `ti-arrow-right` |
| Warning / limitation | `ti-alert-circle` |
| Agent loading / processing | `ti-refresh` |
| Pass / complete | `ti-check` |
| Fail / error | `ti-x` |

---

## 8. Interaction Model

- **Screen switching**: Single `currentScreen` state toggle — `'idea'` → `'studio'`. Direct display swap, no animation.
- **Agent calls**: Triggered by explicit user actions (button clicks, form submission). Never fire on keystroke.
- **Re-grade**: Always available as a manual secondary action in Screen 2 regardless of loop state.
- **Gate enforcement**: Advance button locked via disabled state until gate condition met. No modal interruptions.
- **Inline editing**: Proposal text in Screen 2 is always directly editable. No read-only states.
- **Accept/Reject revisions**: Inline controls on highlighted spans. No separate modal or drawer.

---

## 9. Accessibility Notes

- All icons use `aria-hidden="true"` — decorative only
- Screen visibility via `display: none/block` — screen readers skip hidden screens
- Heading hierarchy: `h2` for screen titles, `h3` for section titles within screens
- Form inputs have associated `<label>` elements
- Disabled buttons use `disabled` attribute, not just visual styling
- Status messages (agent loading, validation results) rendered in the DOM, not only visual

---

## 10. Dark Mode

All colors fully inverted via `@media (prefers-color-scheme: dark)`. The two screen identity hues shift to their deep/saturated dark variants (listed in §2). Neutral tokens (`--color-background-*`, `--color-text-*`, `--color-border-*`) adapt automatically via the host design system. No additional dark-mode overrides needed beyond the screen-specific color classes.

---

## 11. Data Density Philosophy

This UI is intentionally **information-dense at small scale**:
- Font sizes top out at 16px (screen headings); most content at 10–12px
- Cards pack icon + title + 2–4 lines of body + tags into compact height
- Padding is generous enough to breathe but never wasteful
- Two-column card grid maximizes horizontal real estate where applicable
- No decorative whitespace, no large empty states

When building new components, maintain this compact register. If a new component feels spacious compared to existing ones, tighten it. If a new component introduces font sizes above 16px or padding above `1rem`, reconsider.
