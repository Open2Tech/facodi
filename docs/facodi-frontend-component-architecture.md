# FACODI frontend component architecture

## Purpose

This is the operational contract for adding and migrating frontend components.
It turns the existing FACODI visual system into predictable, typed APIs without
creating a second component package or changing the application identity.

The current migration is deliberately bounded: StyleX has a production build
path, a token facade and two real components in the progress flow. Tailwind,
global CSS and Radix remain active. They are removed only after each
replacement is proven.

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
- 50,654 source lines span 690 files in the current audit. Seven TSX files
  exceed 300 lines; `sidebar.tsx` is generated and externally unreferenced.
- 4,869 `className` occurrences and 395 arbitrary-value occurrences show that
  styling is the largest competing-pattern cost.
- Eleven files use CVA. This is acceptable for legacy contracts but should not
  be used to create a parallel StyleX variant system.
- The UI directory contains generated shadcn modules with no external
  importer. Remove them only with the package and test importers after a
  dedicated dependency pass.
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
- Do not add a PostCSS custom pipeline. The official unplugin owns StyleX.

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
- `src/components/catalog`, `auth`, `editorial` and other domains: composed
  patterns with a specific product role.
- `src/entities`: domain types, API calls and query keys.
- `src/features`: TanStack Query and application orchestration.
- `src/pages`: route-level composition, not data access implementation.

Do not create a directory, hook, type file, wrapper or barrel only to complete
a classification. A simple component should remain understandable in one
file.

## Canonical component contract

Use native event and attribute types whenever possible:

```tsx
import * as stylex from '@stylexjs/stylex';
import type { StyleXStyles } from '@stylexjs/stylex';

type Props = {
  children: React.ReactNode;
  variant?: 'primary' | 'secondary' | 'destructive';
  xstyle?: StyleXStyles<{ marginTop?: string }>;
};

export function Example({ children, variant = 'primary', xstyle }: Props) {
  return <div {...stylex.props(styles.root, styles[variant], xstyle)}>{children}</div>;
}
```

Rules:

- Use one semantic `variant`, `size`, `tone` or `state` axis when possible.
- Avoid `isPrimary`, `isSecondary` and other conflicting boolean props.
- Derive variants from domain types or `satisfies` objects.
- Preserve native disabled, loading, focus and event semantics.
- Icon-only controls require an accessible name.
- Use Radix for dialogs, sheets, menus, selects and other complex interaction.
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

## Automated checks

- `bun run audit:ui`: reproducible architecture and styling metrics.
- `bun run typecheck`: repository type check.
- `bun run lint`: includes StyleX validity, unused-style and conflicting-prop
  checks.
- `bunx vitest run <path>`: focused component behavior.
- `bun run build`: official Vite, PWA and SEO production path.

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
