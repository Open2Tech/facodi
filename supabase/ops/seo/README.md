# SEO revision provider — disposable rehearsal only

This directory implements a candidate data-change revision provider for #676. It is intentionally outside `supabase/migrations`. Do not install it in the production project or consume its revisions in the Worker yet.

## Contract and limitations

- Five per-table counters advance after INSERT, UPDATE, DELETE and TRUNCATE, once per statement (including zero-row statements, a conservative invalidation). A rollback rolls back the counter. Each token hashes a random installation nonce and the generation, so reinstall/reset must rotate nonces.
- The private schema, tables and functions are inaccessible to anon, authenticated and service_role. Only the tightly scoped trigger updates its own dependency counter under the owner's privileges. It cannot read or return catalogue content. The reader is SECURITY INVOKER, has no public grants, and returns no rows or private content.
- The reader fails if the source is unconfigured or required triggers are absent/disabled. Re-enabling a trigger is not evidence that no writes were missed: rotate the relevant nonce after repair, restoration, replication or any possible trigger bypass. PostgreSQL restore/replication/partition operations need separate validation.
- Policy epoch rotation is **manual in this prototype**. It does not detect policy, role/grant, function, schema or dependency changes automatically. A trusted deployment gate must make those changes and epoch rotation atomic or refuse revision reuse. The five tables are current minimum dependencies, not a proof of future coverage.
- This design serializes writes to the same dependency counter until commit. Concurrent transactions updating different tables in opposite order could deadlock; benchmark with real multi-table ingestion shapes in a disposable copy before installation. If unacceptable, replace with an alternative revision ledger. No production benchmark or installation is authorized by this file.
- Equal pre/post tokens only establish a candidate revision boundary under the tested assumptions; they do not prove export authenticity or prevent a withdrawal between verification and serving. Require a trusted server-side source, matching project/policy revision, safe atomic publication and a serving-time invalidation strategy before any staged artifact can become public.
- Do not use database credentials in frontend code, expose this schema via PostgREST, grant public execution, or add a new scheduled export job yet.

## Verification

The GitHub workflow `FACODI / SEO revision rehearsal` runs the SQL on a fresh PostgreSQL 17 service with synthetic tables/roles. It tests unconfigured source, denied privileges, ordinary editor DML, per-dependency changes including deletion/truncate, rollback, epoch rotation and missing/disabled triggers. It is not a Supabase production schema test.

Next gates: dependency/policy inventory, automatic fail-closed policy epoch handling, restore/partition coverage, concurrent ingestion benchmark with lock/deadlock measurements, separate review and deployment decision. The existing export remains `publication_ready: false`.

## Rollback design

Before any future deployment, stop consumers and invalidate every prior revision. In a bounded transaction drop only the five named triggers and the candidate functions/tables/schema, after verifying no unrelated dependencies. Never drop a production schema with CASCADE. Since this PR is rehearsal-only, there is nothing to roll back in production.
