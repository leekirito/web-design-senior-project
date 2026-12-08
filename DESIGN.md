---
name: OJT Manager
description: A calm, trustworthy records office for school on-the-job training.
colors:
  paper: "#f2f4f1"
  surface: "#ffffff"
  surface-2: "#fafbf9"
  ink: "#18211f"
  ink-muted: "#5a655f"
  line: "#d6dcd6"
  primary: "#173e3a"
  primary-hover: "#0f2e2b"
  primary-soft: "#e3ece8"
  on-primary: "#f7faf6"
  accent: "#8a5a00"
  accent-soft: "#f3e8cd"
  focus: "#2f6fa3"
  success: "#1f6b4a"
  success-bg: "#e3f1e8"
  success-border: "#9cc9b0"
  warning: "#7a4e00"
  warning-bg: "#fbefd2"
  warning-border: "#ddb670"
  danger: "#a02c25"
  danger-bg: "#fbe6e4"
  danger-border: "#e0a7a2"
  on-danger: "#ffffff"
  info: "#245e91"
  info-bg: "#e4eef7"
  info-border: "#a8c5de"
  neutral: "#4f5a55"
  neutral-bg: "#ecefec"
  neutral-border: "#c9d2cc"
  brand: "#12332f"
  on-brand: "#f2f4f1"
typography:
  display:
    fontFamily: "Newsreader, Georgia, Times New Roman, serif"
    fontSize: "2.5rem"
    fontWeight: 500
    lineHeight: 1.1
    letterSpacing: "-0.02em"
  h1:
    fontFamily: "Newsreader, Georgia, Times New Roman, serif"
    fontSize: "1.875rem"
    fontWeight: 500
    lineHeight: 1.15
    letterSpacing: "-0.015em"
  h2:
    fontFamily: "Newsreader, Georgia, Times New Roman, serif"
    fontSize: "1.375rem"
    fontWeight: 600
    lineHeight: 1.25
    letterSpacing: "-0.01em"
  h3:
    fontFamily: "Newsreader, Georgia, Times New Roman, serif"
    fontSize: "1.0625rem"
    fontWeight: 600
    lineHeight: 1.4
    letterSpacing: "0em"
  body:
    fontFamily: "Public Sans, ui-sans-serif, system-ui, -apple-system, Segoe UI, sans-serif"
    fontSize: "0.9375rem"
    fontWeight: 400
    lineHeight: 1.6
    letterSpacing: "0em"
  small:
    fontFamily: "Public Sans, ui-sans-serif, system-ui, -apple-system, Segoe UI, sans-serif"
    fontSize: "0.8125rem"
    fontWeight: 400
    lineHeight: 1.45
    letterSpacing: "0em"
  micro:
    fontFamily: "Public Sans, ui-sans-serif, system-ui, -apple-system, Segoe UI, sans-serif"
    fontSize: "0.75rem"
    fontWeight: 500
    lineHeight: 1.35
    letterSpacing: "0em"
rounded:
  control: "6px"
  panel: "10px"
spacing:
  page-gutter: "16px"
  page-gutter-sm: "32px"
  panel-padding: "16px"
  panel-padding-sm: "20px"
  section-gap: "16px"
  field-gap: "6px"
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    rounded: "{rounded.control}"
    padding: "0 16px"
    height: "40px"
  button-secondary:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.control}"
    padding: "0 16px"
    height: "40px"
  button-ghost:
    backgroundColor: "transparent"
    textColor: "{colors.ink-muted}"
    rounded: "{rounded.control}"
    padding: "0 16px"
    height: "40px"
  input-default:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.control}"
    padding: "0 12px"
    height: "40px"
  panel:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.panel}"
    padding: "16px"
  status-approved:
    backgroundColor: "{colors.success-bg}"
    textColor: "{colors.success}"
    rounded: "4px"
    padding: "2px 8px"
---

# Design System: OJT Manager

## Overview

**Creative North Star: "The Records Office"**

OJT Manager should feel like a well-kept school file: calm, official, and trustworthy. It is not a flashy productivity app; it is the place where placements, attendance, daily logs, documents, and approvals are recorded clearly enough to be relied on. The interface uses quiet paper surfaces, ledger-like structure, and restrained green-and-brass accents so students and staff can focus on what is true, what is pending, and what needs action.

The product's authority comes from order. Information is grouped into panels, tables, and labeled fields; status is shown plainly with stamps/badges and review trails rather than decorative effects. Serif headings give the system an institutional, record-keeping voice, while a plain sans body keeps forms and dense operational data easy to scan. Motion is minimal and functional, used only to confirm state or soften entry.

**Key Characteristics:**
- Calm, official, and low-drama: the UI reads like a maintained record, not a marketing surface.
- Paper-and-ledger structure: surfaces, rules, tables, and panels create clear filing boundaries.
- Status is explicit: approvals, warnings, and missing actions are labeled in plain language with consistent tones.
- Role-appropriate clarity: each screen answers "what do I do next?" and "what is the current record state?"
- Accessible by default: visible labels, strong focus, readable contrast, and keyboard-friendly controls.

## Colors

The palette is built from paper neutrals, deep record-green ink, and a small brass accent. Green carries primary action and institutional identity; brass is used sparingly for emphasis, seals, and key labels; semantic tones communicate record state without becoming loud.

### Primary
- **Record Green** (`{colors.primary}` / `#173e3a`): Primary actions, active navigation, and the core institutional identity. Use for buttons, active states, and key brand marks.
- **Deep Ledger** (`{colors.primary-hover}` / `#0f2e2b`): Hover/pressed emphasis for primary actions and dark brand surfaces.
- **Mint Wash** (`{colors.primary-soft}` / `#e3ece8`): Soft primary tint for selected/quiet emphasis where a full green fill would be too heavy.

### Secondary
- **Office Brass** (`{colors.accent}` / `#8a5a00`): Sparse emphasis for eyebrows, seals, key labels, and "official" markers. Never a large background fill.
- **Brass Tint** (`{colors.accent-soft}` / `#f3e8cd`): Gentle highlight/selection tint that keeps brass warm but restrained.

### Neutral
- **Paper** (`{colors.paper}` / `#f2f4f1`): App background; the default "desk/paper" canvas.
- **Filing Surface** (`{colors.surface}` / `#ffffff`): Primary panels, inputs, and cards.
- **Quiet Surface** (`{colors.surface-2}` / `#fafbf9`): Secondary surfaces, table headers, hover fills, and subdued containers.
- **Ledger Ink** (`{colors.ink}` / `#18211f`): Primary text and headings.
- **Muted Ink** (`{colors.ink-muted}` / `#5a655f`): Secondary text, hints, metadata, and icons at rest.
- **Rule Line** (`{colors.line}` / `#d6dcd6`): Borders, dividers, table rules, and field outlines.
- **Archive Green** (`{colors.brand}` / `#12332f`): Deep sidebar/aside background for the records-office frame.
- **On Archive** (`{colors.on-brand}` / `#f2f4f1`): Text/icons on Archive Green surfaces.
- **On Primary** (`{colors.on-primary}` / `#f7faf6`): Text/icons on Record Green fills.

### Semantic
- **Approved Green** (`{colors.success}` / `#1f6b4a`) on **Approved Wash** (`{colors.success-bg}` / `#e3f1e8`, border `{colors.success-border}` / `#9cc9b0`): Approved/complete states.
- **Pending Amber** (`{colors.warning}` / `#7a4e00`) on **Pending Wash** (`{colors.warning-bg}` / `#fbefd2`, border `{colors.warning-border}` / `#ddb670`): Pending review, needs attention, caution.
- **Problem Red** (`{colors.danger}` / `#a02c25`) on **Problem Wash** (`{colors.danger-bg}` / `#fbe6e4`, border `{colors.danger-border}` / `#e0a7a2`): Errors, destructive actions, blocked states.
- **Info Blue** (`{colors.info}` / `#245e91`) on **Info Wash** (`{colors.info-bg}` / `#e4eef7`, border `{colors.info-border}` / `#a8c5de`): Neutral informational guidance.
- **Neutral Gray** (`{colors.neutral}` / `#4f5a55`) on **Neutral Wash** (`{colors.neutral-bg}` / `#ecefec`, border `{colors.neutral-border}` / `#c9d2cc`): Inactive/secondary statuses.
- **Focus Blue** (`{colors.focus}` / `#2f6fa3`): Keyboard focus ring/outline. Must remain clearly visible.

**The Stamp Rule.** Semantic colors behave like ink stamps on paper: use tinted backgrounds plus darker text/borders for status badges and alerts. Do not use saturated semantic fills as large decorative page areas.

## Typography

**Display Font:** Newsreader (`Georgia, Times New Roman, serif`)
**Body Font:** Public Sans (`ui-sans-serif, system-ui, -apple-system, Segoe UI, sans-serif`)

**Character:** Newsreader gives headings an institutional, record-book voice; Public Sans keeps forms, tables, and metadata plain, legible, and operational. The pairing should feel like a printed form with typed entries, not an editorial magazine.

### Hierarchy
- **Display** (Newsreader 500, `2.5rem` / 40px, line-height 1.1, tracking -0.02em): Rare hero-scale heading used on the sign-in aside. Use sparingly.
- **H1 / Page Title** (Newsreader 500, `1.875rem` / 30px, line-height 1.15, tracking -0.015em): Primary page titles (`PageHeader`).
- **H2 / Section Title** (Newsreader 600, `1.375rem` / 22px, line-height 1.25, tracking -0.01em): Major section headings when needed.
- **H3 / Panel Title** (Newsreader 600, `1.0625rem` / 17px, line-height 1.4): Panel/section/card titles (`SectionHeader`, empty-state titles).
- **Body** (Public Sans 400, `0.9375rem` / 15px, line-height 1.6): Default UI text, form values, descriptions. Keep reading measure around 65ch (`max-w-[65ch]`) for long copy.
- **Small** (Public Sans 400-600, `0.8125rem` / 13px, line-height 1.45): Labels, table text, buttons, supporting descriptions.
- **Micro** (Public Sans 500-600, `0.75rem` / 12px, line-height 1.35): Metadata, table headers, badges, captions, compact system text. Use `tabular-nums` for counts/times.

**The Form-Ledger Rule.** Headings may be serif; operational content (labels, inputs, tables, statuses, metadata) stays sans for scan speed and consistency.

## Layout

The layout is a structured filing surface. On desktop, the app uses a fixed left record frame and a content pane: `AppShell` is a two-column grid (`232px` sidebar + fluid content) with a sticky full-height sidebar; `AuthScreen` uses a two-column split (`minmax(0,1.05fr)` / `minmax(0,1fr)`) with a sticky full-height brand aside and a scrollable form pane. Mobile collapses to a single column with a top header and horizontal nav.

Content is constrained for legibility (`max-w-[1120px]` in the main app content area). Pages use a page header (`eyebrow` + H1 + supporting description + actions) followed by panels/sections with consistent gaps (`gap-4`/`gap-6`). Panels use `16px` padding (`20px` on `sm+`) and rounded corners; forms use compact vertical rhythm (`gap-4`/`gap-6`) and explicit labels above controls. Tables are real ledger surfaces: header row on Quiet Surface, row dividers, generous cell padding (`px-4 py-3`), horizontal scroll when needed, and a mobile card/list fallback.

Spacing rhythm is practical and tight rather than airy-marketing: 4/6/8/12/16/20/24px steps appear most often. Do not introduce oversized hero whitespace inside operational screens.

## Elevation & Depth

**The Flat-By-Default Rule.** Surfaces are mostly flat and separated by borders, background tone, and alignment. Depth is used to distinguish paper layers (page, panel, overlay), not to dramatize the UI.

- **Base canvas:** Paper (`{colors.paper}`) with no shadow.
- **Panels/records:** Filing Surface (`{colors.surface}`) with a 1px Rule Line border (`#d6dcd6`) and no default shadow.
- **Inset/secondary areas:** Quiet Surface (`{colors.surface-2}`) or tinted semantic washes for status.
- **Overlay only:** User menu/popover uses a subtle panel shadow (`0 1px 2px rgb(24 33 31 / 0.06), 0 16px 40px -24px rgb(24 33 31 / 0.35)`) to lift above the record surface.
- **Inputs:** A minimal top-edge shadow (`0 1px 0 rgb(24 33 31 / 0.02)`) only; do not add floating card shadows.

Avoid decorative blur, glassmorphism, or stacked shadows on content panels. If a state needs emphasis, prefer border/background/text changes over elevation.

## Shapes

The form language is practical and slightly softened, like printed office forms.

- **Controls/inputs/buttons/tabs:** Small radius (`6px`, `rounded-control`) for a precise, utilitarian feel.
- **Panels/cards/tables/overlays:** Medium radius (`10px`, `rounded-panel`) to soften large surfaces without becoming playful.
- **Badges/stamps:** Tight radius (`4px`) for stamp-like status labels; "Approved" seal treatments may use a restrained double border and slight rotation only as a small status marker.
- **Avatars/dots:** Full round for people/identity markers only.
- **Brand mark:** Square seal with a double border (`BrandMark`), not a rounded app icon.

Borders are 1px and quiet by default. Use thicker/double borders only for the OJT seal or explicit approval-stamp moments.

## Components

### Buttons
- **Shape:** Small control radius (`6px`), medium weight sans label, no uppercase shouting.
- **Primary:** Record Green fill (`#173e3a`) with On Primary text (`#f7faf6`), `40px` default height (`sm 36px`, `lg 48px`), horizontal padding `16-20px`. Hover deepens to Deep Ledger (`#0f2e2b`).
- **Secondary:** Filing Surface fill with Rule Line border and Ledger Ink text; hover shifts to Quiet Surface.
- **Ghost:** Transparent with Muted Ink text; hover uses Quiet Surface and Ledger Ink.
- **Danger:** Problem Red fill (`#a02c25`) with white text; use only for destructive/irreversible actions.
- **Focus/disabled:** All buttons show a visible Focus Blue outline (`2px`, offset 2px). Disabled state reduces opacity and uses `not-allowed` cursor.

### Inputs / Fields
- **Style:** Filing Surface background, 1px Rule Line border (`#d6dcd6`), `6px` radius, `40px` height, `12px` horizontal padding, small shadow only for edge definition.
- **Labels/help:** Labels sit above fields in small semibold sans; hint text is micro muted ink; required marker is a red asterisk.
- **Focus:** Border shifts to Focus Blue (`#2f6fa3`) with a soft `2px` ring (`focus:ring-focus/20`).
- **Error:** Border/text use Problem Red; error message includes an icon and clear copy. Do not rely on color alone.

### Navigation
- **Desktop:** Dark Archive Green sidebar (`#12332f`) with brand mark, app name, and vertical nav links. Active item uses a subtle light-on-dark fill and border; inactive items are muted On-Archive text.
- **Mobile:** Top header with brand and account menu; primary nav becomes a horizontal scroll row of compact tab-like links.
- **Account menu:** Plain surface popover with border, small shadow, user identity block, and a clearly labeled red log-out action.

### Tabs
- **Style:** Text tabs on a bottom rule line. Active tab uses a 2px Record Green underline and Ledger Ink label; inactive tabs are muted.
- **Behavior:** Horizontal overflow is allowed for small screens; keyboard arrow/home/end navigation moves focus/selection. Keep tab labels short and literal.

### Cards / Containers
- **Corner Style:** Rounded panel (`10px`).
- **Background:** Filing Surface (`#ffffff`) or Quiet Surface (`#fafbf9`) for secondary blocks.
- **Border/Shadow:** 1px Rule Line border; no shadow except overlays.
- **Internal Padding:** `16px` default, `20px` on larger screens.

### Badges / Status
- **Style:** Small stamp-like pills (`4px` radius, 1px tinted border, tinted background, semantic text). Include an icon plus text label.
- **Tone mapping:** Success=approved/complete, Warning=pending/needs review, Danger=problem/missing/blocked, Info=guidance, Neutral=inactive.
- **Special case:** A "signed/approved" mark may use a restrained double-border seal treatment (as in the auth aside) but only for real approval states.

### Data Tables / Records
- **Style:** Ledger table on Filing Surface with Quiet Surface header row, micro uppercase-free headers, and row hover tint.
- **Content:** Prefer plain text, tabular numbers for time/counts, and explicit status badges.
- **Responsive:** Keep the table scrollable on desktop when needed; on mobile, convert rows to labeled cards with the same field names and actions.

### Alerts / Empty / Error States
- **Alerts:** Tinted semantic panel with icon, optional title, and plain-language guidance.
- **Empty states:** Dashed border, centered icon, short title, one-sentence explanation, and one clear next action when possible.
- **Errors:** Problem-tinted panel with specific message and a retry action when recovery is possible.

## Do's and Don'ts

### Do:
- **Do** use paper neutrals, Record Green, and sparse Office Brass to keep the product calm and official.
- **Do** make record state explicit with labels, icons, and consistent semantic tones (approved, pending, problem, info).
- **Do** keep forms and tables structured: visible labels, clear row/field boundaries, and plain-language actions.
- **Do** preserve strong keyboard focus (`2px` Focus Blue outline, offset) and visible control states.
- **Do** use Newsreader for headings and Public Sans for operational UI text.

### Don't:
- **Don't** turn the product into a generic SaaS dashboard with glossy cards, purple-blue gradients, or decorative startup chrome.
- **Don't** use playful/gamified treatment (mascots, confetti, bouncy celebration, toy-like illustrations) for official records.
- **Don't** rely on color alone for status; every status needs text and a clear icon/label.
- **Don't** add heavy shadows, glass, or noisy motion to "modernize" routine record screens.
- **Don't** hide critical actions behind vague icons; primary actions should read as plain verbs (Log in, Clock in, Save log, Download).
