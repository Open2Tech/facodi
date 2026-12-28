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
