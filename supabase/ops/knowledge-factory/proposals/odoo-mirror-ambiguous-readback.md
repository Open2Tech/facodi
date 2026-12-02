# Ambiguous Odoo mirror writes — #584

Status: implementation proposal, not deployed. The existing job 12 remains active at three records per five minutes. No permissions, credentials, publication gates or production SQL definitions were changed.

## Evidence

On 2 December 2026, 08:37 UTC, the remote Odoo articles 95–97 were updated although cron reported a transport exception. The 08:42 retry completed, and local hashes plus the exact remote article audit subsequently matched 3/3. At 08:45 the operational snapshot succeeded. A separate bounded read using the **existing** mirror credential returned HTTP 200 and 3/3 exact article external-ID mappings through `ir.model.data/search_read`. This is evidence for the article identity read path only, not a validation of the proposed function.

## Scope

The patch adds a private SECURITY INVOKER helper and a single guarded call site in the existing mirror. It acts only after an ambiguous slide transport exception, for batches of 1–3 already released, uniquely mapped articles with released parents. It verifies both managed article and parent external identifiers, full remote article fields, the existing HTML equivalence function, and current desired hashes. It returns IDs in batch order only when the entire batch matches. Normal successful imports, channel creation/release, retirement, unknown IDs and larger batches are not affected. The existing sync function alone owns ledger writes; failed readback remains a failure. No raw error/HTTP body, credential or learner data is included in diagnostic results.

The deployment script checks the exact observed function definition SHA-256 and applies atomically; the rollback reverses the precise anchor and verifies the recovered baseline. This is intentionally outside automatic migrations. Re-review the baseline if it changes.

## Required rehearsal before deployment

Use a disposable PostgreSQL database with the original mirror definitions, catalog fixture data, existing HTML normalization, and stubbed HTTP responses; no production credentials or network writes. Verify all of the following:

- Normal successful import does not invoke readback.
- Simulated commit followed by a transport exception returns IDs in original order, then the native caller records current hashes.
- Wrong or absent article/parent external ID; duplicate mappings; unknown or inactive ledger ID; malformed/oversize responses; wrong model or parent; missing fields; wrong title, HTML, sequence, active/public/preview/category each fail closed.
- Raw or existing normalized HTML can match; no other normalization is accepted.
- Partial match, empty results, authorization error, HTTP failure and failed second read do not acknowledge any batch member.
- Desired hash or mapping changes between remote reads and reconciliation fail closed. Concurrent calls use the existing advisory lock.
- Non-slide phases and explicit import rejections do not use fallback; no release bypass.
- Revoke EXECUTE from public, anon, authenticated and service_role; preserve current caller ACLs and security invoker behavior. No privilege expansion.
- Both guarded apply and rollback succeed on the expected baseline; mismatched baseline refuses changes.
- Measure bounded runtime against the current scheduled timeout. Production acceptance requires cron and independent native audit readback, not merely a successful local test.

The test matrix is a gate, not a claim that the tests have been executed. Keep draft until disposable database rehearsal is complete. Investigate job 19 separately.
