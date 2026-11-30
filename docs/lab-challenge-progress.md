# Private lab challenge progress — staged rollout

Current stage: schema deployed; frontend integration in review. Migration `20261130170626_facodi_lab_challenge_progress.sql` applied to the FACODI Supabase project on 2026-11-30. RLS and minimum grants verified, initial rows: 0. Isolated SQL run 46468530239 passed.

- A milestone is a self-reported completion of an authored formative challenge, never a grade or completion of a video, curricular module or course.
- Store only the authenticated owner, model/challenge identity and server timestamp. No answer, failed attempt, score, simulator parameters, anonymous tracking or Odoo synchronization.
- The primary key prevents duplicate completion. The allowlist bounds rows per learner to the authored catalogue; catalogue additions must update the constraint through a migration.
- Use explicit owner-only RLS and narrowly scoped grants. The frontend cannot set the owner or timestamp. The owner can delete their own milestones; account deletion cascades.
- The migration is applied and the exact generated table type has been incorporated; the authenticated query/mutation hook and opt-in save/remove UI await frontend CI. Each request binds the intended session token without logging or storing it, and owner RLS remains authoritative. Do not silently persist guest answers or claim synced progress before a successful server response.
- Existing video and module progress stay untouched. Validate user switch, network failure/retry, duplicate completion, refresh/cross-device readback, guest access, and deletion before dashboard rollout.

Verification: run `supabase/tests/lab_challenge_progress_rls.sql` as postgres against an isolated database. Do not execute it against production. The existing frontend workflows alone do not prove database RLS behavior.

The path-scoped `FACODI / Lab progress SQL isolation` workflow runs the migration and assertions on disposable PostgreSQL 17 with a minimal `auth.uid()`/roles fixture. This validates real PostgreSQL grants, constraints and RLS enforcement, but does not replace checking the deployed Supabase API/schema and actual Auth behavior before frontend rollout. No additional Supabase branch or paid infrastructure is provisioned.

## Operational follow-through — 2026-11-30

- Production schema validation: transaction-scoped authenticated role using the designated existing test identity. Insert, duplicate retry, own-row readback, mismatched challenge rejection and own-row delete passed. Rolled back; table count after verification was zero. This exercises the real PostgreSQL policy and constraints, not actual password authentication or browser-to-PostgREST connectivity.
- PR #419 browser regression exercises the signed-in flow using synthetic Auth/REST fixtures: guest has zero progress requests, explicit save, simulated failure/retry, reload, dashboard, removal. Real browser/API validation remains separate.
- Recommendations are bounded to three: resume models with incomplete saved practice first, then unstarted models in disciplines with explicitly saved completions. No inference from browsing, no additional tracking, no recommendation for an empty history, and no already-completed or unrelated models. No extra database request; all recommendations use the same private summary.
