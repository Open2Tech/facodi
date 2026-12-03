# Reviewed cultural video release candidate

This is **not deployed** and is deliberately outside automatic migrations until disposable database integration tests and a reviewed migration are available. The project is shared. Do not execute the deployment candidate directly in production or grant service-role access as a workaround.

- The new function is SECURITY INVOKER, uses existing table RLS and checks the actual authenticated editor identity. No role changes, no impersonation. It requires a reviewer explicitly attesting to independent review; a known creator cannot approve their own object. Null creator does not prove independence.
- A single transaction validates and locks the exact object, canonical audiovisual row and private provenance; checks the reviewed timestamps; requires actual recorded matching source observations and specific producer licence evidence. It rejects duplicate published references, malformed identity, stale snapshots and missing checks.
- Only a review decision supplied by a real authorized editor can create a private receipt. No caller-supplied actor. Updates both publication states or neither. No sequence relation, academic credit, curricular association, inferred full review or licence certification. A second call fails closed rather than creating duplicate receipts.
- This is a safe release path, not a global enforcement boundary: existing editor table grants and generic editor updates still exist. They must not be used to circumvent the workflow. A later UI must explicitly obtain the editor's attestation and send the reviewed timestamps, never precheck consent, and display the public credit/source. Withdrawal and separate sequence approval need their own coherent operations.
- Before deployment: run negative SQL tests in a disposable database; add positive tests using **test-only** accounts and fixtures, including noneditor, known creator, stale object/video/source, duplicate row, failure after receipt update, successful atomic release, replay and anon visibility. Verify real app metadata permissions and function grants; create a proper CLI migration; regenerate types; integrate UI and verify published attribution. Do not publish the pilot merely to test. No production function, approval or publication is authorized by this file.

## Disposable SQL verification

The dedicated `FACODI / Cultural release SQL contract` workflow runs a PostgreSQL 17 service using only synthetic rows, fixture auth claims and local credentials. It covers authorization, anonymous sessions, creator exclusion, incomplete checks, stale snapshots, forced rollback after writing the receipt and video, atomic publication, replay rejection and anonymous visibility. The fixture approximates the relevant production RLS contract, not live Supabase Auth or the full schema. Successful CI is necessary but does not establish real Auth integration, two-session concurrency, full schema compatibility, or independent editorial approval.

The final two-session test holds the first release open, checks anonymous readers cannot see uncommitted publication, observes actual blocking through `pg_blocking_pids`, commits, and requires the competing stale release to fail. It checks one receipt and both published rows, in the disposable fixture only. This does not cover races from unrelated direct editor writes or real Auth.

## Real local Auth and REST contract

The second CI job starts a disposable Supabase stack using the repository-pinned CLI and the existing school editorial workflow pattern. It reuses the synthetic cultural fixture while keeping the genuine Auth role and JWT functions. Actual test accounts exercise editor, creator, ordinary authenticated user with spoofed user metadata, anonymous Auth session, anon API role, and service role. The test checks stale review rejection, public visibility, private receipt isolation and the genuine reviewer identity after an authorized synthetic release. Only loopback endpoints are accepted; no production credentials, accounts or records are involved. Full production schema compatibility and a reviewed migration remain separate gates.

## REST conflict semantics

Business conflicts (creator rejection, stale review snapshots, replay and inconsistent evidence) use SQLSTATE `PT409`, mapped to HTTP 409. Do not raise `40001` for these non-transient domain conflicts: PostgREST may retry serialization errors automatically, including a known infinite-retry issue. See https://supabase.com/kb/troubleshooting/high-cpu-and-infinite-transaction-retries-when-using-custom-error-codes-in-rpc-functions-77326b . Actual database serialization failures remain distinct. The local Auth test must receive an explicit HTTP 409 and PT409 body, not a timeout. No production deployment occurred.

## Reviewed withdrawal candidate (not installed)

`withdrawal-candidate.sql` is a separate, one-way archival operation for a released pilot video. It locks object → video → provenance in the publication order, requires an actual authenticated editor and explicit confirmation with reason, validates the exact three snapshots and the linked original receipt, and atomically archives both visible records. The private withdrawal receipt preserves the original review unchanged. No deletion, relation mutation, automatic re-release, or rights certification. Existing direct editor grants are not a global enforcement boundary.

The disposable SQL job runs withdrawal after the concurrency test commits the synthetic publication; tests assert rollback on a forced final-write failure, stale source rejection, authorization, replay, receipt preservation and anonymous invisibility. Before deployment, verify real Auth/PostgREST, hosted schema and public resource/sequence projections, then create a versioned migration and add a dedicated withdrawal UI. Read-only hosted observation 2026-12-03: 20 pilot drafts, zero published; 16 incoming relations, zero public parent relations. This snapshot is not a guarantee of future sequence visibility.

### Hosted projection inspection (2026-12-03, read-only)

- Both hosted status constraints accept `archived` for learning objects and YouTube videos.
- `list_public_editorial_sequences_v2` and `list_public_sequences_for_video_v1` explicitly require the child object to be published and active, the canonical video to be published, and an independently approved relation. Archived references cannot satisfy these predicates.
- `get_public_catalog_counts_v1` and `list_public_resource_topics_v1` explicitly require published active/published objects. Withdrawal excludes the reference from these projections by construction.
- These are inspections of deployed function definitions, not a live withdrawal test. A published empty sequence may still be returned by the summary RPC; the cultural UI currently filters zero-item sequences. Keep relations and historical decisions; separate path approval and cache refresh remain necessary. Audit other public projections before deployment.
- The local Auth suite now tests both release and withdrawal with synthetic accounts, exact REST snapshots, private receipt readback, public invisibility and replay rejection. No real account or data is altered.
