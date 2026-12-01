# School mathematics beta: operator launch and withdrawal checklist

P0 tracker: [#485](https://github.com/Open2Tech/facodi/issues/485). This is an operational checklist, not a release approval, policy migration, or implemented withdrawal function.

## Current baseline (2026-12-01, 12:15 UTC)

- #504 merged at 30d4187a; four PR workflows succeeded. #505 merged; partial availability UI is in source, not yet verified in production.
- Hosted read-only audit: two school courses, 121 modules, zero published courses/modules, zero active school units, zero school editorial decisions, zero of two pilot release policies installed.
- The six exact tuples are defined in [preflight.sql](preflight.sql). Do not extend the allowlist for the initial beta.

## Independent review handoff

Open /editor/course-quality as an existing authorized independent editor. Review each module on its own merits, including original theory, all three objectives, activity, worked solution, and all three formative questions. Record a real decision and any required corrections via the deployed workflow. Record scope and current fingerprint; do not infer approval from this checklist. Do not approve pending audiovisual links as part of an original-content decision. Review curricular alignment separately; no official endorsement, certification, or completeness claim.

| Country | Year | Topic |
| --- | --- | --- |
| PT | 10 | Functions |
| PT | 11 | Sequences |
| PT | 12 | Exponential functions |
| BR | 1 | Functions |
| BR | 2 | Statistics |
| BR | 3 | Volumes |

## Go/no-go sequence

1. Confirm #504 dedicated CI and both policy definitions against hosted schema; version them as a migration with explicit rollback and run isolated positive/negative RLS tests. Never reapply a deployed migration.
2. Complete and test the withdrawal/edit workflow below. Verify real production deployment of #505, including partial availability label and empty states.
3. Run preflight as an authorized operator. A current, independently verified decision and exact fingerprint are mandatory for each released tuple. Verify actual operator authorization; no synthetic IDs or self-assigned roles.
4. Release only individually approved original modules with the tested transaction. Do not activate pending playlists or external links. Start with one tuple, then verify as anonymous and ordinary authenticated users before considering another.
5. Check home → school → country/year → unit → module, mobile navigation, formative feedback/retry, direct URL and draft isolation. Preserve existing catalogue and student data. Optional progress integration is separate, and local quizzes are not completion evidence.
6. Record exact released slugs, decision IDs in restricted operational records, migration/commit, verification results and any outstanding gaps in #485; do not put reviewer identities in public metadata.

## Withdrawal/edit workflow — implementation and test requirements

The current candidate guards detect content fingerprint changes, but a later negative editorial decision with unchanged content is a distinct case. Do not rely on the fingerprint guard alone to withdraw. Do not expose the private review ledger to public roles to solve this.

- Implement an operator-only, bounded, atomic withdrawal operation using the same exact tuple scope and lock order as release. Require explicit reason and expected release fingerprint; validate current graph, then reset the module and its edge to draft/pending visibility (remove release-only metadata without deleting content, relationships or decisions). Preserve all student notes/history. Record withdrawal in restricted operational audit. Reject unknown tuples, conflicting changes and unauthorized callers.
- Deactivate the matching unit and unit object only if no other legitimately public learning material remains. Deactivate the matching course and course object and clear its release-scope label only if no active public units remain. Do not affect other country, course or non-pilot content. Preserve pending support associations.
- For a negative editorial decision after publication, require coordinated withdrawal before the decision is treated as operationally complete; test and close any gap where the latest decision is negative but the original fingerprint is unchanged. For edits, withdraw before modifying review-bound content. Re-release requires a fresh authorized review of the current content and a fresh preflight; never recycle a stale approval.
- Test in disposable schema: exact single-module withdrawal; last-unit cleanup; sibling preservation; pending audiovisual preservation; direct object and catalogue denial for anon and ordinary reader; editor recovery; unchanged-fingerprint negative decision; stale fingerprints, unauthorized and wrong tuple rejection; rollback on partial failure; re-review/re-release; Ifes regression. Verify no deletion or progress mutation.
- No live withdrawal is needed at baseline because nothing is public. Do not run mutation SQL against production until isolated tests, code review and explicit authorization have succeeded.

## Launch wording

Beta: initial mathematics learning materials for selected years in Portugal and Brazil. Not a complete curriculum, official qualification or replacement for classroom teaching. Show only verified availability; do not announce six live modules until anonymous verification confirms all six.
