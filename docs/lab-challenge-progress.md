# Private lab challenge progress — staged rollout

Current stage: schema proposal; no production migration or frontend persistence enabled yet.

- A milestone is a self-reported completion of an authored formative challenge, never a grade or completion of a video, curricular module or course.
- Store only the authenticated owner, model/challenge identity and server timestamp. No answer, failed attempt, score, simulator parameters, anonymous tracking or Odoo synchronization.
- The primary key prevents duplicate completion. The allowlist bounds rows per learner to the authored catalogue; catalogue additions must update the constraint through a migration.
- Use explicit owner-only RLS and narrowly scoped grants. The frontend cannot set the owner or timestamp. The owner can delete their own milestones; account deletion cascades.
- After CI and isolated SQL tests pass, apply via the approved Supabase migration workflow, regenerate the typed client from the target schema, and then add the authenticated query/mutation hook and opt-in save/reset UI. Do not silently persist guest answers or claim synced progress before a successful server response.
- Existing video and module progress stay untouched. Validate user switch, network failure/retry, duplicate completion, refresh/cross-device readback, guest access, and deletion before dashboard rollout.

Verification: run `supabase/tests/lab_challenge_progress_rls.sql` as postgres against an isolated database. Do not execute it against production. The existing frontend workflows alone do not prove database RLS behavior.

The path-scoped `FACODI / Lab progress SQL isolation` workflow runs the migration and assertions on disposable PostgreSQL 17 with a minimal `auth.uid()`/roles fixture. This validates real PostgreSQL grants, constraints and RLS enforcement, but does not replace checking the deployed Supabase API/schema and actual Auth behavior before frontend rollout. No additional Supabase branch or paid infrastructure is provisioned.
