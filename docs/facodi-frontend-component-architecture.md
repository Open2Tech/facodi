# FACODI frontend component architecture

## Purpose

This is the operational contract for adding and migrating frontend components.
It turns the existing FACODI visual system into predictable, typed APIs without
creating a second component package or changing the application identity.

StyleX has a production build path and a token facade. It styles the count
and sequence progress tracks, `Input`, `Checkbox`, `Skeleton`, the native
label in `FormField`, `MobileTabBar`, the shell frame, offline notice and
footer, header layout and search, and the `Button` variants, sizes and
contextual layouts.
Tailwind remains active during the transition. Global CSS owns document
defaults and theme values;
Radix primitives provide accessible behavior and are not a competing styling
system.

## Baseline and measured findings

Baseline before the proof of concept:

| Metric | Baseline |
| --- | ---: |
| Frontend files | 687 |
| Frontend lines | 50,354 |
| TSX files | 365 |
| Production dependencies | 52 |
| Development dependencies | 28 |
| `className` occurrences | 4,874 |
| StyleX component imports | 0 |
| TSX files over 300 lines | 7 |
| Existing CSS files in `src` | 2 |

The reproducible audit is `bun run audit:ui`. Current findings:

- The architecture has a strong data boundary: no presentational component
  imports the Supabase client.
- Four presentation components still own TanStack Query orchestration:
  `IfesLearningJourney`, `IfesStudyProgressPanel`, `SchoolEditorialReview` and
  `CreatorLearningPanel`. `MonthlyChallenge` and `CurriculumArchive` now use
  `useChallengeCommunityCompletions` and `useCourseCurriculumArchives` in
  `features`, with cache identities defined in their entity key modules. Move
  the remaining queries behind feature hooks as each area is migrated.
- The cleanup removed 24 unused UI primitives and their orphaned helpers.
  Tests for live content/status badges remain. The unused typography plugin
  was installed but not configured, so its inert selectors were removed.
- This batch reduced direct dependencies from 53 to 35 (production) and 30
  to 29 (development), and eliminated all CVA call sites.
- The form and loading pass removed the one-consumer Radix `Label` wrapper
  and package (35 to 34 production dependencies). The native label retains
  its `htmlFor` association. `Checkbox` keeps Radix behavior but owns its
  visual variants; decorative `Skeleton` placeholders have typed shapes.
- Radix overlays now use shared browser-native motion rules in `src/index.css`.
  These consume Radix state and placement attributes, preserve exit lifetimes,
  and omit motion under reduced-motion settings. `tailwindcss-animate` and
  the global `@apply` rules are gone; Tailwind utility generation remains.
- `Button` now owns semantic variant and size styling through StyleX tokens.
  Existing `className` overrides still compose through the utility layer during
  migration; do not add new Tailwind overrides, and convert these callers to
  semantic variants or typed StyleX recipes before removing that compatibility.
- Migrated all 128 `learningActionClass` call sites to the contextual `Button`
  layout. The audit reports 140 fewer `className` occurrences (4,675 to 4,535),
  not 140 fewer Tailwind components. Removing unused Vercel Analytics reduced
  direct production dependencies from 33 to 32.
- Remaining Tailwind use is tracked by `bun run audit:ui`.
  Treat `className` counts as a proxy, not a count of Tailwind-dependent
  components: CSS and third-party classes may remain after the migration.
- `strict` mode currently reports 157 diagnostics in 33 files. Enabling it
  globally before resolving those is a false safety signal; strict migration
  therefore proceeds by bounded type contracts and a later dedicated pass.

## StyleX decision

StyleX is accepted for incremental adoption under these conditions:

1. The official Vite entry point `@stylexjs/unplugin` compiles before React.
2. Vite and Vitest use the same compiler configuration.
3. Build output remains one CSS asset family and no runtime styling library is
   added.
4. StyleX ESLint rules are part of the normal lint command.
5. Migrations preserve Tailwind APIs at their external boundary when callers
   already depend on `className`.
6. Production bundle, test, lint, type and browser evidence is captured before
   every expansion.

The POC covers a simple component (`CountProgressTrack`) and a composed
component (`SequenceProgress`), including typed tokens, both themes,
responsive spacing, reduced motion and ARIA progress semantics.
Breakpoint and motion constants are centralized for subsequent consumers.
The POC uses literal media-query keys locally because StyleX 0.19's Vite
development transform can emit invalid `@media var(...)` output during the first
collection when those keys are imported from another module.

Measured production evidence:

| Metric | Existing artifact | POC build | Delta |
| --- | ---: | ---: | ---: |
| Main JavaScript entry | 484,057 B | 484,343 B | +286 B |
| Main CSS asset | 111,946 B | 114,187 B | +2,241 B |
| Production dependencies | 52 | 53 | +1 |
| Development dependencies | 28 | 30 | +2 |
| Production build wall time | not captured | 32.342 s | observed |

The increase is evidence of the current cost, not a predicted long-term saving.
The generated CSS is appended to the existing Vite asset, so no additional CSS
request is introduced. A temporary rendered harness confirmed the primitive and
composed examples at desktop and mobile widths in light and dark themes. It
reported zero horizontal overflow, the expected `progressbar` value contract
(`min=0`, `max=4`, `now=3`) and the reduced-motion override. The harness was
removed after evidence capture.

StyleX variables in `tokens.stylex.ts` reference the runtime variables in
`src/index.css`. This avoids maintaining two palettes. Static, non-theme values
use `defineConsts` in `constants.stylex.ts`. Keep media-query keys literal in
`stylex.create`; using `defineConsts` values as computed keys emits invalid CSS
selectors and breaks Vite's development CSS collection.

The contextual action batch was measured against `2d27435d`, using
`bun run build` with the same CI placeholder environment and gzip budgets:

| Metric (gzip) | Before | After |
| --- | ---: | ---: |
| Initial JavaScript | 330,474 B | 330,964 B |
| Initial CSS | 18,434 B | 18,591 B |
| All JavaScript chunks | 935,350 B | 937,026 B |

All budgets passed. These small increases do not demonstrate a performance
gain; the benefit here is one typed action contract and fewer legacy callers.

## Coexistence rules

- Keep existing Tailwind components unchanged unless the component is being
  migrated as a whole.
- New shared primitives and migrated style-heavy components use StyleX.
- Existing callers may retain `className` on an outer compatibility wrapper.
  Do not pass `className` or `style` to the same host element that spreads
  `stylex.props()`.
- Runtime-only geometry, such as a progress percentage or measured size, may
  use an inline `style` on a plain wrapper. Static presentation still belongs to
  StyleX.
- Use `className` as a migration boundary, not as an extension mechanism for a
  StyleX component. Prefer a narrowly typed `StyleXStyles<...>` prop when
  extension is a deliberate contract.
- Pass the base, variant, layout and `xstyle` to one `stylex.props()` call,
  in that order. The order of concatenated class names cannot resolve atomic
  StyleX conflicts. See [Using styles](https://stylexjs.com/docs/learn/styling-ui/using-styles/)
  and the [official authoring guide for agents](https://github.com/facebook/stylex/blob/main/packages/docs/static/llm/stylex-authoring.md).
- Do not add a PostCSS custom pipeline. The official unplugin owns StyleX.
- While Tailwind is installed, keep Preflight in the named `reset` layer:
  an unlayered reset beats layered StyleX padding and typography even on
  a more specific component. Keep the ordering aligned in Vite and Vitest.
- For a fully migrated control use [`Input`](../src/components/ui/input.tsx)
  as the reference: keep native props and refs, replace real caller overrides
  with semantic variants or a narrow `xstyle`, and verify computed styles
  at mobile and desktop sizes rather than checking generated class strings.
- [`FacodiLayout`](../src/components/layout/FacodiLayout.tsx) and
  [`MobileTabBar`](../src/components/layout/MobileTabBar.tsx) share the tab
  heights; changing them must keep the body padding and offline notice in
  sync, including the compact viewport and safe-area insets.
- [`SiteHeader`](../src/components/layout/SiteHeader.tsx) keeps navigation
  destinations independent of its StyleX tone recipes. Its mobile sheet
  and account dropdown still use the existing Radix wrappers. Use a
  negated minimum for an exclusive breakpoint bound, e.g.
  `@media (min-width: 800px) and (not (min-width: 1280px))`: the production
  minifier can lower `< 1280px` to a fractional maximum that Chromium
  rounds back to 1280px. CI checks the exact edges against the built CSS.

## Source-of-truth map

| Concern | Source |
| --- | --- |
| Runtime colors and light/dark values | `src/index.css` |
| StyleX typed color facade | `src/shared/design/tokens.stylex.ts` |
| Breakpoints, spacing, dimensions, typography, shadows, motion, layers | `src/shared/design/constants.stylex.ts` |
| Legacy Tailwind mapping | `tailwind.config.ts` |
| FACODI visual identity | `DESIGN.md` |
| Product constraints | `PRODUCT.md` |

## Where components belong

- `src/components/ui`: generic primitives with native or Radix behavior.
- `src/components/layout`: application shell and shared page composition.
  [`PersonalLayout`](../src/components/layout/PersonalLayout.tsx) owns the
  `/my` navigation and loading boundary; `App.tsx` registers the routes
  and keeps the access guard outside that layout.
- `src/components/catalog`, `auth`, `editorial` and other domains: composed
  patterns with a specific product role.
- `src/entities`: domain types, API calls and query keys.
- `src/features`: TanStack Query and application orchestration.
- `src/pages`: route-level composition, not data access implementation.

Do not create a directory, hook, type file, wrapper or barrel only to complete
a classification. A simple component should remain understandable in one
file.

## Canonical component contract

Use native event and attribute types whenever possible. For a navigation
action, keep routing props on a single child:

```tsx
<Button asChild layout="contextual" variant="outline" xstyle={styles.courseAction}>
  <Link to="/courses">{t('nav.courses')}</Link>
</Button>
```

For complete examples see [`BackLink`](../src/components/layout/BackLink.tsx)
and [`Login`](../src/pages/Login.tsx). Contextual layout rejects `className`
at type check. Use `layout="wrap"` when only wrapping and a minimum touch
target are needed, such as for Radix alert-dialog actions.

Rules:

- Use one semantic `variant`, `size`, `tone` or `state` axis when possible.
- Avoid `isPrimary`, `isSecondary` and other conflicting boolean props.
- Derive variants from domain types or `satisfies` objects.
- Preserve native disabled, loading, focus and event semantics.
- Icon-only controls require an accessible name.
- Use Radix for dialogs, sheets, menus, selects and other complex interaction.
- Use [`Separator`](../src/components/ui/separator.tsx) for decorative rules.
  It uses a native `hr` hidden from assistive technology; `layout="fill"`
  shares the available width around a label without utility classes.
- Use `PageState` for distinct loading, empty and recoverable error states.
- User-visible copy comes from all four locale files.

## Migration order

1. Audit and baseline metrics.
2. StyleX integration and progress-flow POC.
3. Consolidate typed tokens and architecture contracts.
4. Migrate the smallest used primitives: Button, Input, Text and layout
   primitives, while preserving `asChild`, refs and focus behavior.
5. Migrate App Shell, AppBar and navigation.
6. Migrate `/my`.
7. Migrate educational and multimedia patterns.
8. Consolidate domain and editorial areas.
9. Remove unused shadcn modules, Tailwind plugins and duplicated helpers only
   after import-graph evidence proves they are unused.

No phase starts by rewriting unrelated pages. Each migration keeps a focused
test and visual checkpoint.

Contextual buttons and alert-dialog actions no longer use the legacy variant
export. Next, convert the remaining `Button` overrides and migrate the shared
overlay primitives and `/my` styles. Remove Tailwind and `tailwind-merge` only after migrating
the live utility callers, replacing the document reset, checking selector-based
tests, and validating production desktop, mobile, dark-mode and PWA workflows.

## Automated checks

- `bun run audit:ui`: reproducible architecture and styling metrics.
- `bun run typecheck`: repository type check.
- `bun run lint`: includes StyleX validity, unused-style and conflicting-prop
  checks.
- `bunx vitest run <path>`: focused component behavior.
- `bun run build`: official Vite, PWA and SEO production path.
- `PLAYWRIGHT_PREVIEW=1 bunx playwright test <spec>`: test the existing
  production build instead of starting Vite in development mode.

Future type-strictness work is tracked as a dedicated migration: remove
nullable values from UI contracts at domain boundaries, then enable strict
mode after the current 157 diagnostics reach zero.

## Representative validation tasks

Use these tasks to judge AI-agent ergonomics without self-reported claims:

1. Add a semantic button variant without changing an arbitrary color value.
2. Change the shared touch target and verify migrated controls.
3. Compose a page from an existing primitive, composed state and domain data.
4. Add a responsive spacing token and rebuild the POC.
5. Move one direct component query into a feature hook and keep all states.

Record time, number of files inspected, test evidence and bundle delta for each
task.

## Release and governance

This work is evidence, not approval. A migration lands through a focused
branch, CI, review and the repository merge policy. Deployment and production
verification of `https://facodi.com` occur only after the change is approved
and merged. No agent may bypass review, roles, editorial publication or remote
authorization controls.
