# Barbarizador

A private, goal-oriented roadmap for learners, distinct from an editorial study sequence. A learner defines a goal (e.g. pass the second Calculus II exam), selects a published curricular unit and the relevant published sequences, and chooses a target date. The roadmap distributes diagnosis, sequence study, practice and final self-assessment between the start and deadline. Same-day plans and units without sequences are supported; no materials are invented.

## Integration

- Signed-in learners enter via the dashboard, account menu or the curricular unit's "Barbarize this unit" action. The latter preserves course and unit context through sign-in.
- The private route is noindex, with Worker routing and safe return paths aligned.
- `facodi.barbarizadores` holds private plans in Supabase; the FK links the unit. Selected sequence IDs are a private ordered selection, resolved through the existing public unit-sequence RPC on read. Withdrawn resources are not linked and the personal plan remains available.
- Completion is a self-declared checklist, intentionally independent of academic grades and video progress. Archival is reversible. There is no public publishing, AI inference, cron, sync or new service.
- RLS is owner-only, even for editors; anonymous sessions are excluded. Explicit column grants prevent users supplying or changing the owner. Updates use an `updated_at` precondition to avoid silent cross-session overwrites.

## Validation

- Vitest covers calendar scheduling, input and identity isolation, the preselected unit form, sequence selection, roadmap completion and archive/restore.
- `supabase/tests/barbarizador_rls.sql` exercises grants, creation, updates, invalid steps, owner isolation, editor and anonymous denial. Run on an isolated database with at least one published active curricular unit; it rolls back all fixtures.
- The migration is additive. If the UI needs to be reverted, keep existing private user plans and revert the frontend release rather than deleting the table.
