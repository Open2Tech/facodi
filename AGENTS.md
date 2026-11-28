# FACODI Agent Guide

Fast-start guide for AI coding agents in this repository. Keep changes small, follow existing patterns, and prefer linking to docs over duplicating them.

## Fast Facts

- Product: FACODI, an open digital campus (courses, curricular units, learning objects).
- Organization: Open 2 Technology (Open2 / O2T).
- Stack: React, TypeScript, Vite, Tailwind, shadcn/ui, Supabase (Auth + `facodi` schema), TanStack Query.
- Package manager: Bun only (`bun install`, `bun run <script>`, `bunx <tool>`). If missing from PATH: `export PATH="$HOME/.bun/bin:$PATH"`.
- Source of truth: [README.md](README.md), [AI_RULES.md](AI_RULES.md), [docs/CODEBASE.md](docs/CODEBASE.md), and scoped rules in [.github/instructions](.github/instructions).
- Supabase project ref: `wvkjainfwsyiyfcmbtid`. Odoo is integrated operationally through the Knowledge Factory (not as a frontend dependency); no `public` schema data. FACODI Edge Functions: `facodi-submit-playlist` and `facodi-email-notifications` (invoked from `src/entities/contribution`); `facodi-email-notifications` also drains the private contributor outbox every minute via authenticated cron, independently of the cron-driven analysis worker `facodi-suggestion-analysis`; never call legacy Tube O2 functions.

## Dependency Notes

- `tailwindcss@3.4.19` and `lucide-react@0.462.0` are intentional pins.
- `tsconfig.json` uses `"ignoreDeprecations": "6.0"` while alias migration away from `baseUrl` is pending.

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

- Targeted tests: `bun run test -- <pattern>` (Vitest; do **not** use `--testPathPattern`).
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
- Public units: `status = 'active'` in a published, active course (unit `published` is not a privacy guarantee).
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


## Knowledge Factory — Autonomous continuation

The founder delegates ordinary, reversible technical and operational decisions within existing permissions, budgets, quality gates and repository policy. The goal is durable self-operation, not an endless chat loop. Read [the persistent checkpoint](supabase/ops/knowledge-factory/autonomous-engineering-checkpoint.md) before making changes, then verify current GitHub, Supabase and Odoo state. Treat its observations as dated evidence, not guaranteed current truth.

- Work in bounded iterations: inspect → select highest-impact executable item → implement → test → deliver → verify actual outcome → automate recurring work → persist evidence → select next item.
- A report, PR opened, completed task, waiting CI, inconclusive analysis or blocked mission is not a global stop condition. Work on independent eligible items while dependencies wait. Do not busy-wait or run unbounded retries. Recheck pending work at the next safe opportunity.
- Resolve normal design choices without asking the founder. Prefer existing native Odoo MRP/Quality, existing Supabase/Cloudflare jobs and simple reversible changes. Use existing schedules rather than duplicate schedulers.
- Prioritize P0 incidents, then P1 first real curation release and native reconciliation, recovery of inconclusive AV evidence, generalized evidence-bound batch admission, semantic observability, and student journey validation. Re-evaluate ordering against live evidence. Do not fabricate positive feedback, consensus, quality checks, independent approvals or editorial authorization. Maintain independent reviewer/admin separation and existing branch protections.
- Inconclusive audiovisual evidence is not proof of validity: route to bounded recovery/review, preserving attempt history and global caps. Exhausted budget means defer to the existing reset, not raise limits or change accounts to bypass quotas.
- Persist checkpoint, PR/commit identifiers, tests, actual outputs, blocked dependencies, next executable task, retry timing and rollback instructions. Update existing Control Tower task 117 when appropriate; avoid duplicate tasks and stale writes. Keep one engineering owner/lease where supported; if another execution is actively modifying the same scope, defer that scope.
- Before ending an execution, verify whether another safe, material task is available. If yes, execute it within remaining runtime. End only for actual runtime/tool limits, absence of eligible useful work, or a blocker that affects all remaining work. Never claim an assistant is running continuously unless an actual scheduler is configured. Scheduled sessions are bounded, resumable and may not have all connectors.
- Never modify credentials, roles, access controls, branch protections, billing caps, external communication policies, independent approval gates, or destructive data policy merely to continue. If a necessary action requires authority beyond this scope, record a precise escalation and continue other work.
