---
description: "Use when editing Supabase config, Auth email templates, or the shared Supabase client helpers."
name: "Supabase Backend Rules"
applyTo: "{supabase/**/*,src/shared/api/supabase/**/*.ts,src/integrations/supabase/**/*.ts}"
---
# Supabase Backend Rules

- FACODI uses only the `facodi` schema through the single client in [src/shared/api/supabase/supabaseClient.ts](../../src/shared/api/supabase/supabaseClient.ts) (`db.schema = 'facodi'`). Do not query `public`, call legacy Edge Functions, or integrate Odoo from the frontend.
- The frontend requires only `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` (validated in [src/shared/config/env.ts](../../src/shared/config/env.ts)). No fallbacks, alternate keys, or feature flags.
- Regenerate types read-only with `bun run db:types > src/integrations/supabase/types.ts`.
- Every FACODI migration applied to production must be committed with the exact ledger version (`supabase/migrations`, or `supabase/ops/knowledge-factory/history` for retired KF). `bun run db:drift` compares the production ledger read-only and fails on unversioned or unapplied FACODI migrations.
- Authorization is enforced by existing RLS in `facodi`; roles come only from `app_metadata.role` (`editor`, `admin`). React route guards control navigation only. Never promote accounts or alter shared `auth` triggers.
- Do not run destructive migrations or alter remote tables, policies, or functions without an explicit task.
- Treat [supabase/config.toml](../../supabase/config.toml) as deployment-as-code for hosted settings, including Auth email templates in [supabase/email-templates](../../supabase/email-templates).
- Do not run `supabase config push --yes`. Push with `bunx supabase config push --project-ref wvkjainfwsyiyfcmbtid`, inspect every CLI prompt, and accept only the intended diff. Preserve the `facodi` API schema/search path, `site_url`, redirect URLs, manual linking, MFA TOTP, email confirmations, and OTP length.
- Follow the [Supabase UI adoption contract](../../docs/facodi-supabase-ui-adoption.md) for Auth/Storage/Realtime. Storage changes must be explicitly FACODI-scoped and authorized per bucket, operation, owner/domain path or trusted role; audit existing permissive policy combinations. Never copy tutorial-wide authenticated SELECT/INSERT policies, change unrelated buckets, or mutate Storage metadata directly with SQL. Use Storage APIs; test cross-user and cross-bucket denial in isolation before release.
- Keep service-role access out of the frontend. Never expose secrets through `VITE_*` variables.

## PostgreSQL decision rules

Follow the [engineering contract](../../docs/facodi-postgres-supabase-practices.md). In particular:

- Read the live schema, advisor findings and actual query paths before changing them; compare the migration ledger using `bun run db:drift`. Recover exact SQL from the ledger for a missing already-applied migration; do not reapply it or fabricate a timestamp.
- Prefer constraints, foreign keys and native set-based SQL. Use atomic ON CONFLICT for retryable writes; a partial unique constraint may need a narrow SECURITY INVOKER RPC. Keep per-operation grants/RLS intact. Use explicit authenticated ownership predicates and WITH CHECK; test anonymous, owner, other user and editor as relevant.
- Public views must be security_invoker unless a deliberately reviewed isolation contract says otherwise; privileged RPCs require documented scope, fixed search_path, explicit EXECUTE grants, authorization and allow/deny tests. Never weaken publication guards for speed.
- Project only needed columns, batch aggregations in the DB, and use stable keyset cursors for deep lists. Use bounded offsets only when justified. Index FK/filter/order columns after checking existing partial/compound indexes and query plans; do not drop indexes based on advisor counts alone. Exact coverage totals must follow the same publication contract as the UI.
- Write focused SQL regression tests using disposable fixtures; check migration impact, locks, reversal and production readback. No real learner fixtures, shared-project settings changes, secret material, broad production dumps, or automatic retired-job refresh. Verify current docs/changelog; record measurements, avoid speculative tuning.
