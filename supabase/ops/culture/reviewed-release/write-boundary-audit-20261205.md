# Culture publication write boundary — 2026-12-05

Hosted read-only and rollback audit: 20 consistent pilot drafts, no published pilot, 20 unique canonical video and provenance rows, six records with publisher-specific rights evidence, zero review receipts. Both review RPC migrations installed; anonymous reads returned no draft objects, pending videos or private provenance.

P0 reproduction: a rollback-only UPDATE using a synthetic authenticated editor JWT changed one pilot object's publication flag without a review receipt; all changes rolled back. This is a database authorization gap, not an actual published incident.

The candidate preserves both public RPC signatures and their original checks, moves their implementations into a non-exposed schema, and blocks direct pilot state/identity/receipt changes, deletion and post-release edits for API roles. Normal draft enrichment remains allowed. Privileged database maintenance remains trusted; do not use it to bypass review. The three pilot sequence drafts and any future cultural batch need their own publication contract before release. No KF/Odoo changes, additional jobs or approvals.

Deployment gate: both disposable SQL and local Auth/PostgREST CI must pass. Verify the hosted private schema is not exposed and compare existing RPC definitions against the reviewed originals before installing. Apply the exact tested candidate as a migration, record its generated version in Git, verify direct-write rejection in rollback and anonymous visibility, and confirm the public RPC signatures. Production changes were gated on all four GitHub Actions checks; the Worker preview build was independent of the SQL-only change.

Independent editorial review is still required for actual publication. No video playback verification or curricular approval inferred from oEmbed.

## Hosted deployment

- Exact candidate SHA `08c083146bad0dde02b27da2fc907a23557b9220` passed disposable SQL, real Supabase Auth/PostgREST, build and test, and frontend/browser quality checks at commit `ceedee041d4933d2a8526200b31eb3dad2362207`.
- Both original hosted RPC function bodies matched the repository byte-for-byte; their owners were postgres and search paths empty. The private schema was absent and is not included in repository API schema configuration.
- Migration `20261205003751_facodi_culture_reviewed_write_boundary` applied successfully on 2026-12-05. This file records the exact applied candidate; CI compares the copies.
- Rollback-only hosted assertions passed: direct publication, marker removal, direct video publication and forged receipt rejected; draft metadata edit allowed; incomplete RPC review rejected. No test data persisted. Three enabled triggers; both public wrappers SECURITY INVOKER, private checked implementations SECURITY DEFINER; anon/service role execute denied. All 20 pilot videos remain draft; no anonymous exposure. Twelve additional sources received provenance documentation, not approval. All 20 now have a producer/original-source documentation URL, six still have the existing scoped rights evidence and zero release receipts.
- Cloudflare preview check was not yet complete when the database-only change was applied; confirm full CI on the versioned migration commit before merging. A live browser attempt was unavailable due to connector credits, so do not claim production visual validation or playback.
