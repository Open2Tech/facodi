# FACODI frontend component architecture

## Purpose

This is the operational contract for adding and migrating frontend components.
It turns the existing FACODI visual system into predictable, typed APIs without
creating a second component package or changing the application identity.

StyleX has a production build path and a token facade. It styles the count
and sequence progress tracks, `Input`, `Checkbox`, `Skeleton`, the native
label in `FormField`, `MobileTabBar`, the shell frame, offline notice and
footer, header layout and search, the personal navigation and dashboard frame,
the shared catalogue header, toolbar and filters, and the `Button` variants,
sizes and contextual layouts.
Tailwind remains active during the transition. Global CSS owns document
defaults and theme values;
Radix primitives provide accessible behavior and are not a competing styling
system.

For Supabase UI registry examples, authentication, Storage and Realtime, follow
[the FACODI adoption contract](facodi-supabase-ui-adoption.md): reuse our
existing component and data boundaries, and adapt the relevant behaviors
without installing a second UI system or copying tutorial access policies.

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
- Four presentation components originally owned TanStack Query orchestration:
  `IfesLearningJourney`, `IfesStudyProgressPanel`, `SchoolEditorialReview` and
  `CreatorLearningPanel`. `MonthlyChallenge` and `CurriculumArchive` now use
  `useChallengeCommunityCompletions` and `useCourseCurriculumArchives` in
  `features`, with cache identities defined in their entity key modules. All
  four now consume feature hooks; see the learning-query boundary below.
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
- `strict` mode currently reports 158 diagnostics in 33 files. Enabling it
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

### Catalogue interaction grammar

The next baseline is `e6eeda77`, after the dashboard migration in #790.
The initial public-browser sample covers nine routes at five viewport/theme
pairs: 320/light, 390/dark, 768/light, 1024/dark and 1440/light. It is not
every theme at every width or an exhaustive application audit. Nineteen
existing browser scenarios also passed for visitors, learner profiles,
editor/admin interfaces, permissions and locales using controlled fixtures,
not privileged production accounts.

The public course search was 2,341 px below the top at 320 px, and sequence
search was 1,298 px below the top. Their introductory material remains:
`CatalogHeader.action` now offers a direct `SectionLink` to the toolbar's
`searchId`. With the same public content at 320 px, these actions start at
353 px and 399 px. Activating them puts the input around 105 px from the
viewport top, with its caption visible below the sticky header. This is a
shorter interaction path, not a claim that the page became shorter.

Shared contracts:

- `CatalogHeader` retains the domain's accent and optional count/action;
  `CatalogToolbar` retains the native language `NativeSelect` and debounced
  `SearchInput`, including unknown regional language values.
- When introductory sections precede search, reuse the header action and
  `SectionLink`; do not create another search field or custom scrolling
  handler. The link preserves query parameters and router state, scrolls a
  wrapping label with its caption, and focuses the input rather than the label.
- `ActiveFilters` and `FacetGroup` use `dimensions.touch` (44 px), named
  controls, visible keyboard focus and reduced-motion rules. A long filter
  value remains in its accessible name but truncates inside its container.
  Clearing filters never submits an enclosing form.
- Facets retain native horizontal overflow on phones and wrap from 640 px.
  There is no custom gesture handler or forced snapping.
- A populated monthly challenge exposed a pre-existing 6 px document
  overflow at 320 px that empty fixtures missed. Its action now uses the
  existing `Button layout="wrap"`; the same public comparison has no
  horizontal document overflow after the fix.

Measured against the baseline with the same CI-only build environment:

| Metric | Before | After |
| --- | ---: | ---: |
| Frontend files | 667 | 667 |
| Frontend lines, including tests | 49,574 | 49,805 |
| `className` occurrences | 4,412 | 4,386 |
| Arbitrary Tailwind value matches (heuristic) | 345 | 342 |
| StyleX imports | 40 | 43 |
| Direct production / development dependencies | 31 / 29 | 31 / 29 |
| Initial JavaScript, gzip | 332,783 B | 332,810 B |
| Initial CSS, gzip | 20,511 B | 20,985 B |
| All JavaScript, gzip | 940,541 B | 941,464 B |
| Vite-reported compile time, one local observation | 3.19 s | 5.09 s |

The larger, explicit local recipes increase source lines and compiled bytes.
No dependency or performance saving is claimed. Compile timing is not a
controlled benchmark or end-to-end build timing. All bundle budgets passed.

Validation includes lint, the configured type check, nine focused unit tests
and 26 compiled-browser scenarios. The new catalogue matrix covers 320, 390,
768, 1024 and 1440 px in both themes, keyboard navigation, label/input
visibility, long chips, populated challenges, URL filters and intact fast
typing. Existing tests cover errors, pagination and return continuity.
Two cold-development checks also exercised StyleX collection.
The focused axe scans reported no violations for the rules exercised,
including WCAG 2.2 AA tags on the 320/dark and 1440/light resource views;
this is not a WCAG conformance declaration. Captures were inspected alongside
16 public-data before/after route renderings.

Remaining evidence gaps include physical installed-PWA behavior, virtual
keyboards, unstable connectivity, full role/locale/zoom combinations and
LCP/INP/CLS measurements. No field analytics or tracking were introduced.
Strict-mode debt and the four remaining component-owned query sites are
unchanged; Tailwind and its merge helper still have live consumers.

### Learning-query boundary

The next increment starts at `de61676f`, including #791. All four remaining
component-owned query/mutation sites now consume feature hooks:

- `IfesLearningJourney` and `CreatorVideoReflection` use `usePublicLearning`.
  Nested educational response schemas live in `entities/course/publicLearning.api.ts`,
  alongside the generated-argument RPC reader.
- `SequenceCompanionGuide` receives data from the sequence query; it does not
  start another request for the guide.
- `IfesStudyProgressPanel` uses `useSaveCourseGuideProgress`. Completion still
  requires a nonempty RPC response, invalidates the owner/course cache and
  reports success or failure through the existing localized notifications.
- `SchoolEditorialReview` uses `useSchoolEditorialReview`. The course/queue
  read guards, no-retry policy, exact review payload, fingerprint and queue
  invalidation are preserved. Selection and explicit confirmation stay local
  to the component; RLS remains the authorization boundary.

`courseKeys` owns their cache identities, preserving the existing tuple
values and the compatibility export `courseGuideProgressKey`. Optional
annual RPC filters are omitted instead of passing `null` to generated
non-null TypeScript arguments; the SQL defaults are `NULL`. Video reflection
requires a real identifier before it can execute.

ESLint now rejects query and mutation hook imports from TanStack Query in
non-test `src/components` files, including aliased imports. Existing
`useQueryClient` prefetch/continuity consumers remain permitted. Use entity
keys and feature hooks for new server-state orchestration.

The same rule now covers non-test `src/pages` files. The last page-owned
sites moved to feature hooks: `useIfesEditorialReview` (Ifes quality review,
also localized under `ifesQuality`), `useParticipation` (community intake and
moderation), `useProjectCredits`, `useEmailTemplates` and `useSequenceOrder`
(snapshot parsing moved to `entities/sequence/sequence-order.ts`). Hooks own
queries, validation that guards the request, and cache invalidation; pages
keep form state and per-call effects such as closing a dialog or a toast.

| Metric | Before | After |
| --- | ---: | ---: |
| Component-owned query/mutation sites (audit) | 4 | 0 |
| Strict diagnostics (separate, non-gating probe) | 158 | 154 |
| `className` occurrences | 4,386 | 4,386 |
| StyleX imports | 43 | 43 |
| Production / development dependencies | 31 / 29 | 31 / 29 |

This is a responsibility-boundary increment, not a visual redesign or a
claim of runtime performance improvement. The configured type check and
lint pass. Focused tests exercise independent read failures, inactive video
queries, required identifiers, malformed responses, account/course cache
isolation, private completion and editorial submission safeguards.
The four fixed strict diagnostics came from annual filters and the nullable
video identifier; global strict mode is not yet enabled.

Local validation passed 31 focused tests and 33 compiled-browser scenarios
for account permissions, private profile rights, editorial operations,
independent course loading, study completion, laboratory keyboard/contrast
and sequence reflow. Twelve additional header locale cases passed in
development with the project storage key expected by their fixtures.
The module-error scenario passed in isolation on both base and head but
timed out in the parallel batch; its timing is not evidence of a regression.
The full CI-placeholder production build passed the existing budgets:
332,796 B initial JavaScript, 20,985 B initial CSS and 941,845 B all JavaScript
(gzip). The CSS remains one initial asset. These are artifact sizes, not
LCP, INP, CLS or field performance measurements.

The refreshed public browser sample covers nine routes at 320/light,
390/dark, 768/light, 1024/dark and 1440/light: 45 visits, no page errors and no
horizontal document overflow. These are paired samples, not every role,
theme, viewport or learning state. No physical-PWA or Core Web Vitals
conformance is inferred from them.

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
- Use Radix for dialogs, sheets, menus and other complex interaction. Native
  choices use [`NativeSelect`](../src/components/ui/native-select.tsx); ESLint
  rejects a raw `<select>` anywhere else.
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
mode after the current 154 diagnostics reach zero.

## Learning resumption migration

`ContinueLearning` now keeps its local layout in StyleX and accepts only
typed margin extensions through `xstyle`. Dashboard and Home supply their
existing spacing without utility overrides. Existing theme variables, square
geometry, pink marker, responsive columns and sequence navigation remain.
The marker label has explicit mono typography and wraps less at 320px.
Failed overview, sequence or progress reads use the existing recoverable
`PageState`; cached resumption stays available and retry refreshes only failed
reads. No failed overview is represented as an empty learning history.

Validation includes 320/390/768/1024/1440px in both themes, keyboard navigation,
the next lesson, real fixture progress and the sequence deep link. Two scoped
axe scans cover the resume section at 320px dark and 1440px light; they do not
establish whole-site WCAG compliance. Captures before and after at phone and
desktop sizes preserve the established composition with explicit keyboard focus.

Compared with the query-boundary increment, `audit:ui` counts move from 4,386
to 4,377 `className` occurrences, 342 to 339 arbitrary utility matches and
43 to 46 StyleX imports. Dependencies remain 31 production / 29 development.
The CI-environment production build passes its budgets: entry gzip 150,223B,
initial JS 332,800B, initial CSS 21,088B and total JS 942,145B. These small
increases are not a performance improvement; no field LCP, INP or CLS was
measured. Tailwind still has thousands of consumers and cannot be removed yet.

## PWA installation composition

`InstallAppPrompt` uses local StyleX for both its quiet navigation row and
dismissible personal note, with a typed margin extension for Dashboard.
The existing `promptInstall`, iOS guidance and consent-aware preference storage
remain unchanged. On phones the decorative app icon yields space to the text;
the install action uses the existing wrapping contextual Button. This fixes a
measured action overflow outside its content column at 320px, not a document
overflow. The dismiss target stays 44px and remains inside the note.

Four browser cases cover 320/1440px in both themes, action bounds, dismissal
across reload and session-only preference storage. A native prompt fixture
verifies dispatch; an iOS user-agent fixture verifies expandable guidance and
continued availability in the menu after dismissal. These are Chromium
simulations, not physical iOS or installed-PWA certification.
The combined personal suite passes 19 cases, and ten focused PWA, preference
and Dashboard unit tests pass. Before/after phone and desktop captures were
inspected. No install interruption, duplicate player or new dependency was added.

`audit:ui` now reports 4,360 `className` occurrences and 48 StyleX imports;
339 arbitrary utility matches and 31/29 dependencies remain. The production
build passes budgets at 150,377B entry, 332,954B initial JS, 21,133B initial CSS
and 942,258B total JS (gzip). These are bundle measurements, not field metrics.

## Native select primitive

Before this increment, 38 native selects carried about ten local class
strings: rounded corners against the square geometry, 40px heights in Units
and the learner profile, and several without a visible focus ring.
`NativeSelect` mirrors the quiet `Input`: 44px, square, theme border, the
shared focus ring, reduced-motion transition and native semantics, including
React Hook Form refs. `xstyle` accepts only width, top margin, inline padding
and flex sizing. All consumers migrated, including the header language picker
and catalogue toolbar; `formSelectClass` and its test were deleted. A
`no-restricted-syntax` rule makes the primitive the only possible path.

Rendered checks at 390 and 1440px in both themes measured every visible select
at 44px with a 0px radius and theme border; the Units sort control now aligns
with its search field. The full Vitest suite (1,211 tests), 165 production-build
browser cases and 16 header/personal cases in development passed. `audit:ui`
moves from 4,360 to 4,315 `className` occurrences, 48 to 50 StyleX imports and
20 to 21 primitives; dependencies stay 31/29. Gzip build: entry 150,458B,
initial JS 332,940B, initial CSS 21,164B, total JS 941,409B, all within budget.

## Personal-area surfaces

`MyCourse`, `MonthlyChallenge` and `DiscoveryAlbum` are now StyleX components
with a typed `xstyle` limited to outer spacing and flex sizing, so the
Dashboard places every `/my` section with one `section` style instead of
repeated `mt-8` classes. MyCourse keeps its cyan course marker, square grid of
units with a 1px rule, inset focus ring and mint suggestion edge; its secondary
actions are the contextual link `Button`. The album now reuses
`CountProgressTrack` (which accepts `xstyle` instead of `className`) rather
than restyling a native `<progress>` with vendor pseudo-elements; its summary
hides the disclosure marker with `display: flex` and `list-style: none`.
`colors.inkForegroundMuted` names the 80% ink-foreground used on the challenge.

Rendered checks: MonthlyChallenge at 320 and 1440px in both themes matches
production within 2px; MyCourse pick and summary states at 320 and 1440px in
both themes keep 44px controls and no horizontal overflow; the open album
shows no overflow at 390 and 1440px. The full Vitest suite (1,211 tests) and
40 personal, laboratory and pathway browser cases passed. `audit:ui` moves
from 4,315 to 4,218 `className` occurrences and 50 to 60 StyleX imports, with
328 arbitrary Tailwind values left; dependencies stay 31/29.

## Release evidence and remaining scope

The learning-query, resumption and PWA increments landed through #792, #793
and #794 after their required checks passed. Matching Workers production
deployments and read-only smoke checks passed for `4c629598`, `605a631b`
and `00d82ede`, respectively. Canonical `facodi.com` smoke passed after the
latest code deployment. A real public search for `UFES` retained focus,
showed two results and preserved its query when returning from course detail.
Private journeys use intercepted fixtures, not production account promotion.

This is not completion of the entire StyleX migration. `MyCourse`, remaining
personal/domain surfaces and Radix overlays still need bounded migrations.
There are 154 strict diagnostics and thousands of live utility consumers;
the legacy reset, Tailwind and `tailwind-merge` cannot yet be deleted safely.
Physical PWA, comprehensive private-role visual coverage and field performance
remain unverified. The operational checkpoint records those next actions and
the dirty historical worktrees that must be preserved during cleanup.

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
