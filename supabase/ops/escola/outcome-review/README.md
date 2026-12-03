# School outcome self-review persistence (review only)

Depends on #642. Separate from module/video/lab progress and community quiz results: checked criteria are voluntary self-reports, not marks, credit, course completion or mastery. No Odoo sync. No free text, answers, or attempts stored.

Candidate SQL uses one row per owner/outcome/content fingerprint/criterion index. The fingerprint includes the exact current criteria, original guidance, worked check and reference identity/title/URL. Clients fetch the server fingerprint before saving; read only matching current-version rows; old rows remain owner-readable/deletable, never credited toward the current version. Insert with conflict-ignore; uncheck via exact-key delete. RLS uses auth.uid(), excludes anonymous-auth, validates the published school outcome and its public linked reference; clients cannot supply another owner or timestamp. No UPDATE grant. No privileged function. Existing tables/policies untouched.

## Release gate

- Proposal outside migrations intentionally: do not run in production, no applied migration.
- Isolated database with school catalog: apply proposal transactionally, run rollback-checks.sql as admin, validate positive/negative RLS cases including hidden parent/unit/course and withdrawn linked resource; check duplicate rows, stale version, anonymous-auth, cross-owner isolation and owner reset. Run Supabase security/performance advisors. Tests written, not executed.
- Confirm #642 delivery; then implement a typed entity API, private user-scoped query keys, explicit server-confirmed saves and error recovery. Use current fingerprint only; no optimistic claim of saved or mastered. Sign out clears selections. On failure retain local unsaved state, no automatic grade. Validate authenticated browser flow with test accounts.
- After isolated validation and review, promote proposal to versioned migration, apply in dependency order, regenerate types, verify before exposing persistence UI.
- Dashboard aggregates only own current-version self-reports, clearly distinct from course completion. No automatic score or recommendation based solely on a tick.
- No production schema or learner data changes made by this PR. Do not delete learner records to roll back a later frontend release; disable feature first and preserve rows.

Status (2026-12-03): #642 merged; post-merge GitHub checks succeeded, production verification pending. #615 remains blocked. No hosted development branch found. The dedicated GitHub Actions SQL job runs PostgreSQL 17 with synthetic catalog/auth fixtures and rollback-only security tests, not actual Supabase Auth/PostgREST. Live read-only anon verification returned 414/414 linked outcomes using verified_external_reading_curation + external_landing_page after replacing a timed-out text-cast join with indexed UUID identity. Proposal now requires that exact scope and safely rejects malformed UUIDs. CI result, real isolated Auth/PostgREST integration and advisors remain pending; no production DDL.
