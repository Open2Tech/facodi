# FACODI Agent Guide

Fast-start guide for AI coding agents in this repository. Keep changes small, follow existing patterns, and prefer linking to docs over duplicating them.

## Fast Facts

- Product: FACODI, an open digital campus (courses, curricular units, learning objects).
- Organization: Open 2 Technology (Open2 / O2T).
- Stack: React, TypeScript, Vite, Tailwind, shadcn/ui, Supabase (Auth + `facodi` schema), TanStack Query.
- Package manager: Bun only (`bun install`, `bun run <script>`, `bunx <tool>`). If missing from PATH: `export PATH="$HOME/.bun/bin:$PATH"`.
- Source of truth: [README.md](README.md), [AI_RULES.md](AI_RULES.md), [docs/CODEBASE.md](docs/CODEBASE.md), and scoped rules in [.github/instructions](.github/instructions).
- Supabase project ref: `wvkjainfwsyiyfcmbtid`. No Odoo integration, no `public` schema data. FACODI Edge Functions: `facodi-submit-playlist` and `facodi-email-notifications` (invoked from `src/entities/contribution`); `facodi-email-notifications` also drains the private contributor outbox every minute via authenticated cron, independently of the cron-driven analysis worker `facodi-suggestion-analysis`; never call legacy Tube O2 functions.

## Operational priority — 2026-12-03

The founder has suspended Knowledge Factory automation and Odoo integrations to reduce shared Supabase load. Do not reactivate KF/Odoo cron jobs, webhooks, synchronization or scheduled production without an explicit new instruction. Keep direct curricular and audiovisual enrichment running concurrently, preserving publication rules. Use private on-demand indicator snapshots for administrative metrics; do not introduce periodic refresh jobs. Historical KF instructions below are retained for reference and do not override this decision.

## Continuous engineering — Knowledge Factory (suspended)

When the task is the autonomous evolution of FACODI, a progress report is not a stopping condition. Start with [the operational checkpoint](supabase/ops/knowledge-factory/autonomous-engineering-checkpoint.md) and [KF operations](supabase/ops/knowledge-factory/README.md); verify the current branch, open PRs, actual production state and scoped instructions. The existing frontend prohibition on Odoo calls remains in force: Odoo is a server-side operational integration only.

**Learner-platform boundary (founder decision, 2026-11-29).** Learner identity, authentication, profiles, enrolment, personal progress/history, resume-learning and learner dashboards belong exclusively to FACODI/Supabase. Odoo is the internal Knowledge Factory (MRP, Quality, Projects and operational reporting) and a public eLearning content mirror, not a second learner platform. Do not implement learner identity or progress synchronization with Odoo, or extend its student-facing account features. Public content/navigation improvements and aggregated non-identifying operational metrics remain in scope. Preserve existing records and customizations; this scope decision does not authorize deleting user data.

- Run repeated bounded cycles: inspect → prioritize → implement → test → integrate when gates pass → verify → checkpoint → select and begin the next executable task. Choose the next task yourself; no routine confirmation is needed within the authorized scope.
- Treat waiting for CI, provider evidence, independent editorial review, qualifying feedback or a single unavailable connector as a dependency of that task, not of the entire mission. Move to an independent safe task, then recheck the dependency. Use native auto-merge only if enabled and all required gates are respected; otherwise verify checks and reviews before merging.
- Default to existing architecture, least privilege, reversible changes, small PRs, bounded retries, idempotency and existing budgets. Never fabricate evidence, feedback, independent review or QC approval; never self-assign protected roles or bypass controls. Keep unresolved items explicitly pending and continue unrelated work.
- Prioritize native MRP reconciliation, real second-lot admission, recovery of inconclusive audiovisual evidence, first legitimate end-to-end release, semantic observability, and autonomous work scheduling, subject to current checkpoint evidence. Preserve PULSE safeguards and independent editorial review.
- Transfer repeatable operations to existing approved schedulers, queues and workers. Do not claim that a chat agent continues after the session ends; durable application jobs and a separate authorized engineering runner are distinct. Do not add an unbounded runner or silently expand budget, credentials or permissions.
- Before a session limit, stabilize operations, update the existing checkpoint with evidence, PR/CI state, unresolved blockers and the exact next executable action. Stop only at a real session/resource limit, safety boundary, explicit stop request, or when no justified safe task remains. A report, open PR or partial milestone alone is not a reason to stop.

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

- Targeted tests: `bunx vitest run <path-or-pattern>`; full `test`/`test:coverage` also run Node tests, so do not forward Vitest filters to those chained scripts.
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

- `src/entities/*`: domain types, query keys, and Supabase API functions (`course`, `auth`, `facodi` access rules)
- `src/features/*`: TanStack Query hooks and orchestration (`auth`, `courses`)
- `src/components/*`: UI by domain (`ui`, `layout`, `auth`, `course`, `editorial`)
- `src/shared/*`: config, validation, navigation helpers, shared Supabase client, test utilities
- `src/pages/*`: route-level pages, lazy-loaded in [src/App.tsx](src/App.tsx)
- `src/i18n/*`: localization (pt, en, es, fr kept aligned)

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
- Supabase access only in `src/entities/*/*.api.ts`, through [src/shared/api/supabase/supabaseClient.ts](src/shared/api/supabase/supabaseClient.ts); use `getSupabaseErrorMessage()` for errors.
- Prefer shadcn/ui primitives and Tailwind; compose classes with `cn()` from [src/lib/utils.ts](src/lib/utils.ts). `src/lib/` holds only `cn()`.
- No hard-coded user-facing strings; update all four locale files together.
- Use `@/` alias imports.
- Global providers live in [src/app/providers/AppProviders.tsx](src/app/providers/AppProviders.tsx).

## Adding Pages

1. Add the component in `src/pages/`.
2. Register it with `React.lazy()` in [src/App.tsx](src/App.tsx) and add the `<Route>` (wrap with `ProtectedRoute` when private).
3. Add i18n keys in all locales.

## Deployment

Static SPA: `bun run build` → `dist/`. Cloudflare uses [wrangler.jsonc](wrangler.jsonc) with a small routing Worker ([src/worker](src/worker)) that only runs for `/` (home snapshot) and for paths no static file matches (SPA shell with 200 for app routes, real 404 otherwise; keep [src/worker/routes.ts](src/worker/routes.ts) in sync with `App.tsx`, the test checks it); Docker serves `dist/` via nginx ([Dockerfile](Dockerfile)). There is no runtime metadata server. The canonical origin is `https://facodi.com` (`SITE_ORIGIN` in [src/shared/seo/seo.ts](src/shared/seo/seo.ts)); Auth callbacks use the app origin.

## Generated Artifacts

- Do not edit `dist/` by hand.
- [src/integrations/supabase/types.ts](src/integrations/supabase/types.ts) is generated from the remote `facodi` schema.
