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

<!-- impeccable:design-map -->
Name: FACODI
Colors: primary: sun-marker hsl(64 100% 50%); secondary: tab-cyan hsl(188 63% 52%); tertiary: margin-blue hsl(213 57% 50%); neutral: warm-paper hsl(50 60% 98%); error: correction-red hsl(0 75% 42%) (+15 more in the sidecar)
Fonts: Space Grotesk (display, headline, title, body, body-ui); IBM Plex Mono (label)
Spacing: xxs 4px, xs 8px, sm 12px, md 16px, lg 24px, xl 32px, xxl 48px
Radius: none 0px, micro 2px
North Star: "O caderno marcado"** — warm paper, navy ink and
Rules:
- The One Marker Rule. Use sun yellow to draw attention to the key action or
- The Navy-on-Fill Rule. Sun and marker-tab fills use navy text.
- The Mixed-Case Rule. Keep headings mixed case.
- The Tabular Count Rule. When counts and durations are presented as aligned
- The Ruled Surface Rule. Let borders and tonal changes do the structural
Elevation:
- Control: 0 2px 4px rgba(0, 0, 0, 0.08)
- Panel: 0 4px 8px rgba(0, 0, 0, 0.12)
- Dialog: 0 8px 16px rgba(0, 0, 0, 0.16)
Don't:
- Don't use hard offset shadows or glass effects; the built system uses
- Don't use white text on sun or marker-tab fills, or use Margin Blue as
- Don't let status or content color replace its written label.
- Don't invent components or token values beyond patterns evidenced in
Do:
- Do use the sun marker for the primary action or key emphasis, and use
- Do pair content-type color with an icon and written label.
- Do separate paper surfaces with ruled borders and ink bands.
- Do keep focus visible and honor reduced-motion preferences.
- Do keep number-oriented metadata in mono with tabular numerals when it
Map: src/index.css
Map: src/shared/design/tokens.stylex.ts
Map: src/components/catalog/contentTone.ts
Map: src/shared/design/constants.stylex.ts
Map: src/components/ui/button.tsx
Map: src/components/ui/input.tsx
Map: src/components/catalog/SearchInput.tsx
Map: src/components/layout/SiteHeader.tsx
Full: .impeccable/design-full.md (read a section when you need its detail)
