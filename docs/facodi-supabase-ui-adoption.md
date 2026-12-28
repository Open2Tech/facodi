# FACODI — adopting Supabase UI patterns

This is a decision record and rollout checklist, not authorization to change production. It complements the [frontend component contract](facodi-frontend-component-architecture.md) and the [backend rules](../.github/instructions/backend.instructions.md). Apply it to new work and to measured improvements of the existing application.

## Source and decisions

Reference: [Getting Started with the Supabase UI Library](https://youtu.be/loN2PPfmeR4) (12:52). The demo illustrates a greenfield app, not a production security configuration.

| Video time | Decision for FACODI |
| --- | --- |
| 00:08–01:33 | Adopt accessible, composable source-owned UI patterns. Do not introduce another UI system. |
| 01:42–03:15 | Evaluate snippets, not a registry-wide installation. Do not initialize shadcn again, force peer dependencies or hard-code a dark theme. |
| 03:22–04:50 | Reuse existing authentication forms, navigation and feedback. Adapt relevant behavior, not generated Next.js pages or duplicate clients. |
| 04:55–05:48 | Keep the current Supabase project and singleton client. Do not create a project or change region as part of UI work; evaluate latency and migration impact separately if needed. |
| 05:48–07:55 | Keep the public catalogue accessible to guests and protect personal/editorial data with server-side authorization. Do not render or log whole user/session objects. |
| 08:06–10:29 | Consider reusable upload UX only for a defined learning or editorial need; link canonical public resources by default. |
| 10:30–12:23 | Reject unscoped authenticated SELECT/INSERT policies on shared Storage. Treat the tutorial's permissive predicates as demonstration-only. |
| 12:25–12:50 | Realtime is mentioned, not implemented in the demo. Prefer existing query invalidation or bounded polling until a specific use case justifies it. |

## Architecture and user experience

- Keep Bun, React/Vite, React Router, Cloudflare, StyleX tokens, Radix behavior, existing UI primitives and four locales; respect `DESIGN.md` and `PRODUCT.md`. No Next.js, Vercel, parallel Tailwind/shadcn design system, additional lockfile or forced dependency installs. Legacy Tailwind stays until controlled migration. Review registry source, dependencies, license, accessibility and bundle impact before copying any snippet; prefer an existing component or a small local implementation.
- Preserve the shared `facodi` client (`VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` only). Entity API modules own calls; feature hooks own orchestration and query keys; components own presentation. Do not reintroduce Odoo, legacy functions, public-schema business data or duplicate session handling. Keep credentials out of source, logs and public bundles.
- Reuse AuthShell, FormField, PasswordForm, Login and the existing AuthProvider. Keep Google OAuth and email/password, email confirmation/resend, recovery and account management coherent; do not add providers just because a demo supports them. Keep PKCE, safeReturnPath, callback handling, INITIAL_SESSION and identity/role cache invalidation. Treat anonymous Auth users as guests; trusted roles come from app_metadata. Route guards are UX, not a substitute for RLS. Never gate the published catalogue behind sign-in.
- Verify keyboard and touch operation, native semantics, visible focus, localized messages, password-manager/autofill behavior, loading/error/retry/empty states, light/dark and reduced motion. Use the existing theme initialization; measure first-paint flash rather than hard-coding a theme.
- Prioritize coherent, progressive UC sequences mapped to official curricula, reusable educational content, working personal learning progress and editorial quality over generic profile, chat, file-library or collaboration features.

## Storage and upload contract (only if justified)

1. Start with the domain object, ownership, publication lifecycle, permitted file types/size, retention and a reason linking is insufficient. Keep original author credit, source, and verified license/access distinction. Do not duplicate public resources or create an unstructured library that competes with UC sequences.
2. Reuse the entity/feature boundary. Use private, explicitly FACODI-scoped buckets for restricted records and drafts; give objects unpredictable IDs within a validated owner or domain path. Download through authorized Storage APIs/signed URLs with short expiry; never cache restricted responses in public CDN caches. Public buckets deliberately permit public downloads; do not put drafts or notes there.
3. Every relevant Storage policy must scope `bucket_id` and operation to the intended owner, authorized domain membership or verified editorial role. For writes, validate the path and authorization in WITH CHECK; UPDATE needs both existing-row and resulting-row checks. Do not use unscoped USING (true), WITH CHECK (true), authenticated-only predicates or user-editable metadata as authorization. Check the union of existing permissive policies before concluding a new policy is restrictive. Never alter another product's buckets or policies; don't use service-role as an RLS workaround.
4. Configure bucket MIME and size allowlists, per-user quotas if needed, file count, validation of actual content where appropriate, quarantine/review for untrusted materials, and no active HTML/SVG uploads by default. Sanitize display names; use IDs rather than arbitrary client filenames for paths. Do not overwrite objects by default. Explicit upserts need the corresponding SELECT/INSERT/UPDATE permissions. Handle partial failures, retry/cancel, progress and authorized deletion/orphan reconciliation. Use Storage APIs, not direct SQL changes to `storage.objects` or `storage.buckets`.
5. An upload is not publication. Use the existing editorial approval and publication flow for public resources. Default to a native accessible file input; add drag/drop only if it adds real value. Private notes/submissions remain owner-scoped. Test using synthetic files and users in an isolated environment; never inspect other users' real files to test authorization.

## Realtime and AI

- Add a subscription only for a concrete requirement (e.g. editorial processing progress) after measuring query invalidation/polling. Scope events or private topics, authorize membership, handle reconnect and teardown on logout/unmount, and bound fan-out/load. Never expose private learning activity or student presence by default. Do not change shared project-wide Realtime settings for an unproven feature.
- AI assistance may suggest code or content; review against this contract, the existing RLS, official sources and independent editorial controls. No auto-promotion, credential expansion, unsupervised publication or new AI dependency solely because a tutorial mentions one.

## Next production phase — order and gates

- **P0: integrity and authorization.** Reconcile pending database PRs and the production migration ledger (`bun run db:drift`, read-only); record current Auth settings, exposed schemas, grants, RLS, Storage scopes and advisor findings, without collecting private records. Verify existing access and query performance. Prepare additive, versioned migrations with exact scope and rollback; confirm preview/staging tests and approval for the intended target. Never run a global config push or change another product's resources.
- **P1: auth and UI.** Audit existing flows first; fix verified gaps rather than generate replacements. Test guest and anonymous-auth catalogue access, confirmed/unconfirmed email, Google sign-in, expired links, resend, PKCE callback, external next-path rejection, recovery, logout, cache separation, and normal/editor/admin route and server authorization. Check slow session initialization, mobile/keyboard, both themes, four locales and regression of learning/progress flows.
- **P2: selective Storage or Realtime.** Require a named learner/editorial use case and a minimal pilot. Test anonymous/other-user/owner/editor and cross-bucket denial with synthetic data. Validate size/type/quotas, errors, cancellation and signed URL expiry where applicable. Establish retention and cleanup before enabling uploads. Keep optional features off until approved and tested.
- **Release gates:** `bun run audit:ui`, targeted Vitest, `bun run lint`, `bun run typecheck`, `bun run test`, `bun run build`, relevant E2E and DB policy tests; confirm migrations and CI, review actual changes and compare before/after latency/error measurements. After approved deployment, verify public pages and private-route/auth behavior, access policies, logs/advisors and key curricular flows; retain a rollback plan and evidence. Never claim production readiness from a successful build alone.

## Official references

- [Supabase UI Library](https://supabase.com/blog/supabase-ui-library) · [UI Library documentation](https://supabase.com/ui).
- [React quickstart](https://supabase.com/docs/guides/getting-started/quickstarts/reactjs) · [PKCE](https://supabase.com/docs/guides/auth/sessions/pkce-flow) · [Row level security](https://supabase.com/docs/guides/database/postgres/row-level-security).
- [Storage access control](https://supabase.com/docs/guides/storage/security/access-control) · [bucket fundamentals](https://supabase.com/docs/guides/storage/buckets/fundamentals) · [Storage schema](https://supabase.com/docs/guides/storage/schema/design) · [file limits](https://supabase.com/docs/guides/storage/uploads/file-limits).
- [Realtime authorization](https://supabase.com/docs/guides/realtime/authorization).
