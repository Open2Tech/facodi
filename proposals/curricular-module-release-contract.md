# Curricular module release: versioned independent review

Status: proposal only, not a migration or publication authorization. 2026-12-04.
Related: #520 (source-first), #561 and #676 (catalogue performance), #485 (independent review).

## Observed production baseline

Read-only preflight executed on the canonical facodi schema: 14 UAlg drafts with preliminary editorial approval, 5 with 11 approved associations to 10 live UCs and one approved public primary source each; 9 are attached only to courses not live. Zero recorded course editorial review decisions for all 14. The 5 live-course candidates are scheduler, Carnot, software testing, elasticity and torque. No publication was performed. 21 SELECT policies on learning_object_relations, 10 UAlg-specific. Existing course_editorial_review_decisions issue_key check permits only ifes-admin26 and escola-v1 module scopes; do not disguise a UAlg decision under these prefixes. No production DDL, role changes, KF, Odoo or cron.

Run [the read-only preflight](curricular-module-release-preflight.sql) on demand. The query counts decisions, not valid independent approvals. A count > 0 is not a release gate. It was executed successfully on production as an operator; not benchmarked through PostgREST.

## Proposed reusable contract

1. Reuse an existing review decision flow after a reviewed migration extends its issue-key scope (or choose an equivalent existing canonical review receipt). Require real authenticated reviewer identity, a recorded author identity distinct from reviewer, explicit approved decision, review timestamp and immutable content fingerprint. Bind the exact module revision, primary source, source evidence scope and exact association set. Missing creator identity requires resolution by an authorized operator, never fabricated IDs. Preserve preliminary review metadata and batch identifiers. Do not copy previous review labels to another batch.
2. Use an atomic, bounded release transaction to verify the decision, source access, content version and scope; require published active course, unit and mirror objects; require primary approved public source and all proposed module associations explicitly reviewed. Record a narrowly scoped release receipt, not a client-writable metadata boolean. No independent review inferred from arithmetic or automated checks. Never expose private reviewer details through public resources.
3. Prefer a single reusable authorization path based on a trusted, indexed association-level release record; replace redundant historical policy branches only after proving parity with existing public associations. Never repurpose structured_catalog_import, resource_suggestion_review or historical batch values to gain visibility. Do not remove historical policies without equivalent behavior. Keep write privileges restricted. No broad grants, no new exposed tables, no SECURITY DEFINER bypass; if a private indexed receipt lookup is needed, review its privileges and public query plan explicitly.
4. Keep current frontend API shape and existing relations. Verify actual UC module and module-detail source rendering on production and mobile/desktop before declaring release; checking video sequence alone is not sufficient. No new periodic jobs or full-table work in the request path.

## Acceptance and rollout

- Positive: independently reviewed, version-matching exact module→source and UC→module associations become visible for anon and authenticated non-editor.
- Negative: draft module, draft parent course/unit or mirror, missing/withdrawn decision, same author/reviewer, modified revision, missing/unpublished source, pending/rejected and unrelated association all remain invisible; untrusted callers cannot manufacture the receipt or alter review identity. Existing public resources remain visible.
- Replay: same decision and payload does not create duplicate relations; a modified payload requires fresh review. Rollback reverses only the new release receipt/flags, not past evidence or student progress.
- Performance: compare actual anon query planning and execution on a representative unit before/after, with bounded row counts and same parameters; CI + security advisors; don't claim improvement without measurement. Reconcile with #561/#676 before removing any policy.
- Deliver next as a small reviewed migration and tests, not automatic production rollout. First candidate batch is exactly the five live-course drafts; all nine other drafts await course/source and independent review. Preserve existing approval state and source URLs; no fake independent decisions or role promotions.

## Source verification

The five candidate source pages were accessible on 2026-12-04. Original examples were rechecked (OpenStax University Physics 1 §§12.2, 12.3, Volume 2 §4.5; OSTEP CPU scheduling README; MIT 6.031 Testing). This is source validation, not independent review or completed student execution. 
