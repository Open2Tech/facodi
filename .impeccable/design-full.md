---
name: FACODI
description: Open digital campus that maps free videos and resources onto real university curricula.
colors:
  warm-paper: "hsl(50 60% 98%)"
  navy-ink: "hsl(216 56% 18%)"
  sun-marker: "hsl(64 100% 50%)"
  sun-marker-pressed: "hsl(64 100% 46%)"
  white-sheet: "hsl(0 0% 100%)"
  ruled-grey: "hsl(214 26% 95%)"
  pencil-grey: "hsl(219 21% 37%)"
  hairline: "hsl(216 22% 86%)"
  field-edge: "hsl(219 15% 49%)"
  ink-foreground: "hsl(210 7% 95%)"
  correction-red: "hsl(0 75% 42%)"
  tab-cyan: "hsl(188 63% 52%)"
  tab-mint: "hsl(141 59% 78%)"
  tab-orange: "hsl(36 100% 60%)"
  tab-pink: "hsl(337 100% 72%)"
  tab-coral: "hsl(7 100% 74%)"
  margin-blue: "hsl(213 57% 50%)"
  night-desk: "hsl(222 54% 9%)"
  night-sheet: "hsl(219 52% 14%)"
  night-ink: "hsl(222 60% 6%)"
typography:
  display:
    fontFamily: "Space Grotesk, system-ui, sans-serif"
    fontSize: "4.15rem"
    fontWeight: 600
    lineHeight: 1.1
    letterSpacing: "-0.04em"
  headline:
    fontFamily: "Space Grotesk, system-ui, sans-serif"
    fontSize: "2.25rem"
    fontWeight: 600
    lineHeight: 1.15
    letterSpacing: "-0.02em"
  title:
    fontFamily: "Space Grotesk, system-ui, sans-serif"
    fontSize: "1.125rem"
    fontWeight: 600
    lineHeight: 1.35
  body:
    fontFamily: "Space Grotesk, system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.5
  body-ui:
    fontFamily: "Space Grotesk, system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: "1.25rem"
  label:
    fontFamily: "IBM Plex Mono, ui-monospace, monospace"
    fontSize: "0.8125rem"
    fontWeight: 500
    lineHeight: 1.3
rounded:
  none: "0px"
  micro: "2px"
spacing:
  xxs: "4px"
  xs: "8px"
  sm: "12px"
  md: "16px"
  lg: "24px"
  xl: "32px"
  xxl: "48px"
components:
  button-primary:
    backgroundColor: "{colors.sun-marker}"
    textColor: "{colors.navy-ink}"
    rounded: "{rounded.none}"
    padding: "8px 20px"
    height: "44px"
  button-outline:
    backgroundColor: "transparent"
    textColor: "{colors.navy-ink}"
    rounded: "{rounded.none}"
    padding: "8px 20px"
    height: "44px"
  input-text:
    backgroundColor: "hsl(var(--card))"
    textColor: "hsl(var(--foreground))"
    rounded: "{rounded.none}"
    padding: "8px 12px"
    height: "44px"
  nav-link-active:
    backgroundColor: "{colors.sun-marker}"
    textColor: "{colors.navy-ink}"
    rounded: "{rounded.none}"
    padding: "8px 12px"
  filter-chip-active:
    backgroundColor: "hsl(var(--background))"
    textColor: "hsl(var(--foreground))"
    rounded: "{rounded.none}"
    padding: "0 12px"
    height: "44px"
  type-badge-video:
    backgroundColor: "{colors.tab-pink}"
    textColor: "{colors.navy-ink}"
    typography: "{typography.label}"
    rounded: "{rounded.none}"
    padding: "4px 8px"
  type-badge-unit:
    backgroundColor: "{colors.tab-orange}"
    textColor: "{colors.navy-ink}"
    typography: "{typography.label}"
    rounded: "{rounded.none}"
    padding: "4px 8px"
  video-card:
    backgroundColor: "hsl(var(--card))"
    textColor: "hsl(var(--card-foreground))"
    rounded: "{rounded.none}"
    padding: "16px"
  auth-shell-panel:
    backgroundColor: "hsl(var(--ink))"
    textColor: "hsl(var(--ink-foreground))"
    rounded: "{rounded.none}"
---

# Design System: FACODI

## Overview

**Creative North Star: "O caderno marcado"** — warm paper, navy ink and
marginalia gathered around a real curriculum.

FACODI feels like an open-campus study notebook: calm paper surfaces, readable
navy text, ruled divisions and small marker gestures. The academic, human voice
stays clear and welcoming; resource thumbnails and curriculum context carry the
content rather than decorative chrome. The sun marker is the strongest accent,
while the colored tabs act like useful index marks.

The light theme leads with warm paper; dark mode shifts to a deep desk and
sheet. Both retain square forms, visible borders and accessible focus. The
implemented interface uses restrained soft shadows on controls, player chrome
and transient surfaces, not hard offset depth or glass effects.

**Key Characteristics:**
- Warm paper and navy ink in light mode; deep desk, sheet and ink in dark mode.
- Sun marker for the primary action and the most important emphasis.
- Colored, named tabs for content types; current navigation can inherit its
  section's marker color.
- Ruled borders and mostly square surfaces; soft shadows are limited to
  controls, player chrome and transient surfaces.
- Space Grotesk for interface and reading text; IBM Plex Mono for labels and
  numeric metadata.

## Colors

The HSL palette is defined in `src/index.css` and consumed through the shared
StyleX facade in `src/shared/design/tokens.stylex.ts`.

### Primary
- **Sun Marker** (`sun-marker`): primary actions, selected controls and marked
  emphasis; its pressed state uses `sun-marker-pressed`.

### Secondary
- **Marker Tabs** (`tab-cyan`, `tab-mint`, `tab-orange`, `tab-pink`,
  `tab-coral`): type-coded fills shared through
  `src/components/catalog/contentTone.ts`. Their role is clarified by an icon
  and written label.
- **Margin Blue** (`margin-blue`): a tertiary mark color; keep it out of text
  roles.

### Neutral
- **Warm Paper** (`warm-paper`) and **White Sheet** (`white-sheet`): light
  canvas and raised paper-like cards or fields.
- **Navy Ink** (`navy-ink`) and **Ink Foreground** (`ink-foreground`): primary
  text and contrast on dark ink surfaces.
- **Ruled Grey** (`ruled-grey`), **Pencil Grey** (`pencil-grey`),
  **Hairline** (`hairline`) and **Field Edge** (`field-edge`): quiet fills,
  secondary text, dividers and control borders.
- **Correction Red** (`correction-red`): destructive and error states.
- **Night Desk**, **Night Sheet** and **Night Ink**: the dark theme's page,
  card and ink-surface colors.

### Named Rules
**The One Marker Rule.** Use sun yellow to draw attention to the key action or
emphasis, not as a broad decorative wash. Other marker colors remain available
where content type or route tone gives them meaning.

**The Navy-on-Fill Rule.** Sun and marker-tab fills use navy text. Do not put
white text on these light fills; keep labels explicit so color never carries
meaning alone.

## Typography

**Display Font:** Space Grotesk (with system-ui, sans-serif)
**Body Font:** Space Grotesk (with system-ui, sans-serif)
**Label/Mono Font:** IBM Plex Mono (with ui-monospace, monospace)

Space Grotesk keeps headlines and reading text direct and approachable. IBM
Plex Mono supplies a quiet notebook-margin voice for metadata, badges and
figures.

### Hierarchy
- **Display** (600, 4.15rem maximum, 1.1): large home-level statement; the
  rendered hero is 1.875rem on phones and steps up at wider breakpoints.
- **Headline** (600, 2.25rem, 1.15): page titles and major sections.
- **Title** (600, 1.125rem, 1.35): cards, rows and panel headings.
- **Body** (400, 1rem, 1.5): the base reading size and line-height.
- **Body UI** (400, 0.875rem, 1.25rem): compact controls and dense interface
  copy.
- **Label** (Plex Mono 500, 0.8125rem): badges, counts and metadata; uppercase
  is used for compact labels, while button treatments may use the component's
  uppercase sans style.

### Named Rules
**The Mixed-Case Rule.** Keep headings mixed case. Reserve uppercase for compact
metadata and established control treatments.

**The Tabular Count Rule.** When counts and durations are presented as aligned
figures, use mono with tabular numerals.

## Layout

The shared page maximum is 80rem, with a 20px page gutter and a 24px base
container padding in Tailwind. Use the actual content pattern: separated rows
for curriculum lists and grids when thumbnails or grouped resources benefit
from them. Forms and narrow content stack on phones; keep long or localized
labels wrapping inside their own region.

The header stays sticky and switches to desktop navigation at 800px. Below that
width, the menu is a scrollable sheet; touch controls use a 44px minimum
dimension. Shared spacing is `xxs` 4px, `xs` 8px, `sm` 12px, `md` 16px, `lg`
24px, `xl` 32px and `xxl` 48px, with a 20px page gutter. These values come from
`src/shared/design/constants.stylex.ts`; responsive breakpoints are defined in
the Tailwind configuration and component styles.

## Elevation & Depth

Surfaces are flat by default and separated by ruled borders, tonal contrast and
ink bands. The implementation uses soft shadow tokens for buttons, popovers and
dialogs, with stronger diffuse shadows only where a transient surface or player
control needs separation. There is no glass treatment or hard offset-shadow
language.

### Shadow Vocabulary
- **Control** (`0 2px 4px rgba(0, 0, 0, 0.08)`): subtle control and focus-state
  depth.
- **Panel** (`0 4px 8px rgba(0, 0, 0, 0.12)`): filled buttons and popovers.
- **Dialog** (`0 8px 16px rgba(0, 0, 0, 0.16)`): dialogs and button hover
  states.

### Named Rules
**The Ruled Surface Rule.** Let borders and tonal changes do the structural
work; reserve soft shadows for the interactive or transient components that
already use them.

## Shapes

The form language is square and border-led. Tailwind's radius scale resolves
to 0px; the shared StyleX constants allow a restrained 2px micro-radius on the
standard checkbox. Inputs, buttons, cards and major panels remain square.
Borders are generally 1px, with 1.5px control edges and visible 2px focus
outlines where specified.

## Components

### Buttons
- **Primary:** sun fill with navy ink, 44px default height and 20px horizontal
  padding; the built-in variant includes a soft control shadow and state
  treatment.
- **Outline:** transparent or paper-grounded fill, visible ink border and
  sun-filled hover state.
- **Source:** `src/components/ui/button.tsx`.

### Inputs / Fields
- **Style:** 44px default height, card surface, 1.5px edge and 12px horizontal
  padding; focus changes the border and adds a visible ring.
- **Search:** `SearchInput` keeps a local draft and debounces URL-backed changes.
- **Source:** `src/components/ui/input.tsx`,
  `src/components/catalog/SearchInput.tsx`.

### Navigation
- **Style:** sticky header with FACODI wordmark, cyan full stop and labeled
  links; active route tones follow the relevant section marker. The mobile menu
  uses a focus-managed sheet.
- **Source:** `src/components/layout/SiteHeader.tsx`,
  `src/components/layout/SiteHeader.styles.ts`.

### Chips
- **Type labels:** square marker-tab fill, navy mono text, icon and visible
  written type name. Content tone is centralized rather than assigned ad hoc.
- **Editorial status:** outlined mono label with a status swatch; unknown states
  fall back to coral.
- **Source:** `src/components/catalog/TypeBadge.tsx`,
  `src/components/catalog/ActiveFilters.tsx`,
  `src/components/editorial/StatusBadge.tsx`.

### Cards / Containers
- **Learning materials:** bordered sheets with titles and contextual content
  tones. Video cards lead with a real 16:9 thumbnail, then show duration and
  title; hover and focus use border/title/ring feedback.
- **Open-campus aside:** `AuthShell` pairs an account form with a navy
  information panel and segmented marker rule.
- **Source:** `src/components/resource/VideoCard.tsx`,
  `src/components/layout/LearningCard.tsx`,
  `src/components/auth/AuthShell.tsx`.

### Signature Details
- **Brand rule:** the header and footer use a thin segmented strip of marker
  colors, implemented by `src/components/layout/BrandRule.tsx`.
- **Surface composition:** shared sheet and title classes live in
  `src/components/layout/surfaceClass.ts`.
- **Progress:** localized sequence counts and progress tracks are implemented
  by `src/components/sequence/SequenceProgress.tsx` and
  `src/components/ui/CountProgressTrack.tsx`.

## Do's and Don'ts

### Do:
- **Do** use the sun marker for the primary action or key emphasis, and use
  other marker fills only when a content or route meaning supports them.
- **Do** pair content-type color with an icon and written label.
- **Do** separate paper surfaces with ruled borders and ink bands.
- **Do** keep focus visible and honor reduced-motion preferences.
- **Do** keep number-oriented metadata in mono with tabular numerals when it
  needs to scan as a count or duration.

### Don't:
- **Don't** use hard offset shadows or glass effects; the built system uses
  flat surfaces and restrained soft shadows.
- **Don't** use white text on sun or marker-tab fills, or use Margin Blue as
  text.
- **Don't** let status or content color replace its written label.
- **Don't** invent components or token values beyond patterns evidenced in
  `src/`.
