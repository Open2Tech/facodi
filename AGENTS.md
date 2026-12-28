# FACODI Agent Guide

Fast-start guide for AI coding agents in this repository. Keep changes small, follow existing patterns, and prefer linking to docs over duplicating them.

## Fast Facts

- Product: FACODI, an open digital campus (courses, curricular units, learning objects).
- Organization: Open 2 Technology (Open2 / O2T).
- Stack: React, TypeScript, Vite, StyleX, Radix, legacy Tailwind, Supabase (Auth + `facodi` schema), TanStack Query.
- Package manager/runtime: Bun 1.5 (`bun install`, `bun run <script>`, `bunx <tool>`). If missing from PATH: `export PATH="$HOME/.bun/bin:$PATH"`.
- Source of truth: [README.md](README.md), [AI_RULES.md](AI_RULES.md), [docs/CODEBASE.md](docs/CODEBASE.md), and scoped rules in [.github/instructions](.github/instructions).
- Supabase project ref: `wvkjainfwsyiyfcmbtid`. No Odoo integration, no `public` schema data. FACODI Edge Functions: `facodi-submit-playlist` and `facodi-email-notifications` (invoked from `src/entities/contribution`); `facodi-email-notifications` also drains the private contributor outbox every minute via authenticated cron, independently of the cron-driven analysis worker `facodi-suggestion-analysis`; never call legacy Tube O2 functions.

## Operational priority — 2026-12-04

Knowledge Factory and Odoo integration is retired. Do not reactivate its cron jobs, webhooks, synchronization or scheduled production without an explicit new instruction. Preserve historical records and existing educational content. Keep direct curricular and audiovisual enrichment running under publication rules; use private on-demand indicator snapshots, not periodic refresh jobs. Historical KF documents are references, not execution plans.

## Continuous engineering

For autonomous FACODI maintenance, consult the [operational checkpoint](supabase/ops/knowledge-factory/autonomous-engineering-checkpoint.md) and verify the current branch, open PRs, production state and scoped instructions before changing code or data. Learner identity, authentication, enrolment and progress belong exclusively to FACODI/Supabase. Do not delete user data or historical integration records.

- Use bounded cycles: inspect, prioritize, implement, test, integrate after required gates, verify and checkpoint. Move to independent safe work while a dependency is pending.
- Prefer existing architecture, least privilege, reversible changes, small PRs and bounded retries. Preserve PULSE safeguards and independent editorial review; never self-assign protected roles, fabricate evidence or approvals, bypass controls, expand credentials or claim a chat agent continues after its session ends.
- Before a session limit, update the existing checkpoint with evidence, pending gates, blockers and the next executable action.

## PostgreSQL / Supabase engineering

- Read [the PostgreSQL and Supabase engineering contract](docs/facodi-postgres-supabase-practices.md) and scoped backend instructions before database changes. Prefer native SQL, canonical relationships, measured indexes, server-side aggregates and atomic upserts; no ORM, duplicate persistence or speculative infrastructure.
- Validate real schema/ledger and permissions before changes; require versioned SQL, isolated allow/deny tests, readback and evidence. RLS is authorization, not a substitute for explicit filters; keep private data out of public caches. Never change shared Auth/Tube/Open2 settings to fix FACODI.
- Sequence-first coverage is an actual published course → unit → ordered sequence → approved material contract, aligned to official curriculum. Use exact aggregates when reporting coverage; distinguish estimates, drafts, and provisional matches.

## Dependency Notes

- `tailwindcss@3.4.19` and `lucide-react@0.462.0` are intentional pins.

## Commands

| Goal | Command |
|---|---|
| Development (port 8080) | `bun run dev` |
| Build | `bun run build` |
| Preview build (port 4173) | `bun run preview` |
| Lint | `bun run lint` |
| Type check | `bun run typecheck` |
| Tests | `bun run test` |
| E2E tests | `bun run test:e2e` |
| Regenerate `facodi` types | `bun run db:types > src/integrations/supabase/types.ts` |

- Targeted UI tests: `bunx vitest run <path-or-pattern>`; Node-compatible script tests use `bun test` through `test:node`. Full `test`/`test:coverage` run both suites, so do not forward Vitest filters to those chained scripts.
- Keep `bun.lock` as the only lockfile.
- Never run `supabase config push --yes`; inspect the diff and preserve remote Auth/API settings (see [.github/instructions/backend.instructions.md](.github/instructions/backend.instructions.md)).

## Environment

Only two public variables, validated in [src/shared/config/env.ts](src/shared/config/env.ts), with no fallbacks or extra flags:

```dotenv
VITE_SUPABASE_URL=
VITE_SUPABASE_PUBLISHABLE_KEY=
```

Never expose service-role or other secrets through `VITE_*`.

## Architecture Boundaries

- `src/entities/*`: domain types, query keys, and Supabase API functions; shared FACODI access and publication rules live in `src/entities/facodi`
- `src/features/*`: TanStack Query hooks and orchestration (`auth`, `courses`)
- `src/components/*`: UI by domain (`ui`, `layout`, `auth`, `course`, `editorial`)
- `src/shared/*`: config, validation, navigation helpers, shared Supabase client, test utilities
- `src/pages/*`: route-level pages, lazy-loaded in [src/App.tsx](src/App.tsx)
- `src/i18n/*`: localization (pt, en, es, fr kept aligned); `languages.ts` is the only list of supported languages

## Auth & Permissions

- Supabase Auth (email/password, PKCE). Session state lives in [src/features/auth/useAuth.tsx](src/features/auth/useAuth.tsx); it waits for `INITIAL_SESSION` before rendering private routes and clears the query cache when the identity or role changes.
- Roles come only from `app_metadata.role` ([src/entities/facodi/access.ts](src/entities/facodi/access.ts)): `editor`/`admin`; anything else is a regular user. Never promote accounts.
- Route guards in [src/components/auth/ProtectedRoute.tsx](src/components/auth/ProtectedRoute.tsx) control navigation only; RLS in `facodi` is the real authorization.
- Post-login redirects must go through `safeReturnPath()` in [src/shared/lib/navigation.ts](src/shared/lib/navigation.ts).

## Catalog Rules

- Public courses: `published = true AND status = 'active'`.
- Public units: live RLS requires `published = true AND status = 'active'` in a published, active course. Preserve published-unit filters; verify the live policy before changing visibility assumptions.
- Public learning objects: `published = true` with status `active` or `published`. Do not use `learning_object_relations` publicly (editor-only).
- New editorial content starts as draft with manual origin; no hard deletes. Sanitize HTML via [src/components/course/SafeHtml.tsx](src/components/course/SafeHtml.tsx).
- Use real empty states; no mock catalogs.

## Conventions

- Reuse schemas from [src/shared/lib/validation.ts](src/shared/lib/validation.ts); forms use React Hook Form + Zod.
- Server state via TanStack Query hooks in `src/features/*/queries`, keys from `src/entities/*/*.keys.ts` (covered by [src/entities/queryKeys.test.ts](src/entities/queryKeys.test.ts)).
- The Bun-native lint command applies the ESLint-compatible project rules, including the ban on TanStack query/mutation hook imports in non-test components; cache prefetch via `useQueryClient` remains allowed.
- Supabase access only in `src/entities/*/*.api.ts`, through [src/shared/api/supabase/supabaseClient.ts](src/shared/api/supabase/supabaseClient.ts); use `getSupabaseErrorMessage()` for errors.
- Reuse FACODI primitives in `src/components/ui`. Use StyleX for new shared primitives and migrated components; reserve Tailwind and `cn()` for unmigrated surfaces.
- Native choices use `NativeSelect` (`@/components/ui/native-select`); lint rejects raw `<select>`.
- Compose styles with one `stylex.props()` call per element. Pass a typed `xstyle` to migrated primitives instead of concatenating generated classes.
- Read [the frontend architecture contract](docs/facodi-frontend-component-architecture.md) before adding shared UI. Put shared StyleX tokens in [src/shared/design](src/shared/design), keep component styles in the component file, and expose typed `StyleXStyles` only when extension is intentional.
- No hard-coded user-facing strings; update all four locale files together.
- Use `@/` alias imports.
- Global providers live in [src/app/providers/AppProviders.tsx](src/app/providers/AppProviders.tsx).

## Component Contract

- Reuse the smallest existing primitive or composed component before creating an abstraction.
- For Supabase UI examples, authentication, Storage or Realtime, follow [the adoption and rollout contract](docs/facodi-supabase-ui-adoption.md). Adapt source to existing FACODI components; do not install a parallel design system or copy permissive demo policies. Production changes require a verified target, scoped migration and release gates.
- Use semantic props such as `variant`, `size`, `tone` and `state`; avoid visual names or multiple conflicting booleans.
- Preserve native HTML props, refs, keyboard behavior and accessible names. Use Radix for complex focus, dismissal and modal behavior.
- Keep data access in entities/features. A presentational component consumes typed data and never owns Supabase calls.
- Loading, empty and recoverable error states use distinct components and explicit actions.
- Run `bun run audit:ui`, targeted Vitest, `bun run typecheck` and `bun run lint`; use the production build for bundle evidence.

## Adding Pages

1. Add the component in `src/pages/`.
2. Register it with `React.lazy()` in [src/App.tsx](src/App.tsx) and add the `<Route>` (wrap with `ProtectedRoute` when private).
3. Add i18n keys in all locales.

## Deployment

Static SPA: `bun run build` → `dist/`. Cloudflare uses [wrangler.jsonc](wrangler.jsonc) with a small routing Worker ([src/worker](src/worker)) that only runs for `/` (home snapshot) and for paths no static file matches (SPA shell with 200 for app routes, real 404 otherwise; keep [src/worker/routes.ts](src/worker/routes.ts) in sync with `App.tsx`, the test checks it); Docker serves `dist/` via nginx ([Dockerfile](Dockerfile)). There is no runtime metadata server. The canonical origin is `https://facodi.com` (`SITE_ORIGIN` in [src/shared/seo/seo.ts](src/shared/seo/seo.ts)); Auth callbacks use the app origin.

SEO snapshots read the full public catalogue (~14k rows) only in Workers Builds (`WORKERS_CI=1`), the Docker image, against a local Supabase, or with `FACODI_SEO_LIVE=1`; other local builds stay static-only so they do not load production. Opt in only to validate SEO output, never in loops.

## Generated Artifacts

- Do not edit `dist/` by hand.
- [src/integrations/supabase/types.ts](src/integrations/supabase/types.ts) is generated from the remote `facodi` schema.
