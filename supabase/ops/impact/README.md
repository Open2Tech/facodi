# Impact assessments — draft core
This change adds a pure scoring module and a non-executable schema proposal for opt-in longitudinal assessments. It does not enable any data collection or add a new route. All identities and responses remain in Supabase; Odoo can receive disclosure-reviewed aggregates only. Do not copy individual answers or create learner contacts there.

## Contract
One versioned instrument per project/cycle; one answer per question, participant and phase. A missing answer is absent, never zero. Compare only the same participant, cycle, instrument version and complete paired assessments. Report the valid pair denominator and attrition; self-ratings are not observed skills or causal evidence. Follow-up permission and timing are separate launch requirements. The prototype supports fixed 1–5 scales only, not a generic form builder.

## Release requirements
The SQL under supabase/ops/impact is a proposal outside the migration directory. Do not execute it as part of deployment. Before applying: confirm controller, purpose, legal basis, consent/notice version, retention/deletion, transfer safeguards and age eligibility. Implement transactional submission and withdrawal, version immutability, phase windows, restricted cohort enrolment and RLS (including anonymous auth denial). Test negative cases and rollback in an isolated database. Keep reporting disabled until disclosure review. An approved policy is not implied by CI success. No migration or existing data changes are included.

## Test
`bun run test -- src/entities/impact/assessment.test.ts`
