# Curricular dispatch correlation — phase 1 (#589)

Proposal only. Not a migration and not deployed. Supabase connectivity is unstable on 2026-12-02; do not make production changes for provider incidents.

The existing authenticated worker claims through kf_claim_curricular_reuse_review_v1 before acknowledging and runs the assessment under EdgeRuntime.waitUntil. A lost HTTP response can coexist with a durable job. Split cron19/24 already isolates local refresh and release from remote transport.

The proposal adds a small private receipt keyed by a request UUID, not a second assessment queue. The correlated claim wrapper uses the existing claim lock and calls the existing claim function unchanged. The claim and receipt commit together. The original lease is returned only to the initial delivery; a repeated request gets no lease or candidate. Lookup verifies the job's exact request ID and returns sanitized status. Absence of a receipt is unknown, not proof of failure. No quota, approval, provider, or release changes. Learner roles have no access.

Phase 1 rehearsal uses a disposable PostgreSQL 17 database and a contract stub of the existing claim. It does NOT prove integration with the full live claim, HTTP behavior, concurrent sessions, service_role ACLs in production, or delivery semantics. Those remain required before deployment.

Phase 2, deliberately not included: persist a stable dispatcher request identity before sending HTTP, propagate it through the authenticated worker, use the correlated RPC, and check receipt status without a second paid request. No fallback to a fresh claim for an existing request. Preserve one scheduled attempt/hour. A missing receipt is an unknown acknowledgment; no automatic retry solely on missing response. Use bounded retention reviewed separately; do not delete request receipts to allow replay. Test actual current v1 definitions, overlapping sessions, late receipt, unclaimed request, quota, stale/mismatched identity, worker error and rollback. Validate production schema/role/hash and deploy only after provider recovery and CI. The original function and jobs remain unchanged.

Rollback before integration: remove only new RPCs/table, after confirming no callers and preserving any real receipts. Never remove real analysis jobs or reset quota/approval evidence. Once wired, first stop/restore the dispatcher and worker to the original compatible contract, then preserve receipts before removing unused code.
