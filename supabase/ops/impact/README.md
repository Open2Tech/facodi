# Impact assessments v0.1 — review-only prototype

Scope: reusable cohorts for the same eight-item digital confidence instrument, separate from general learner profiles (PR #435). Not a general survey builder, not an Odoo identity sync, and not an active data collection system.

## Instrument digital-confidence-v1
Order is fixed at every phase:
1. Enviar um e-mail com um anexo.
2. Aceder ao gov.pt com a Chave Móvel Digital.
3. Reconhecer uma mensagem de burla.
4. Fazer uma videochamada.
5. Preencher um formulário online.
6. Escrever e guardar um documento.
7. Procurar uma oferta de emprego online.
8. Usar uma ferramenta de IA com cuidado.

Scale: 1 cannot do; 2 needs step-by-step assistance; 3 needs some assistance; 4 needs a little assistance; 5 independently. Unanswered = SQL NULL. Never collect actual credentials. Phases: entry, exit, six-month follow-up. This is self-reported confidence, not observed competence.

## Files
- schema.draft.sql: owner-only three-table prototype, not a deployment migration.
- paired-gain.sql: internal read-only candidate metric; no external report.
- paired-gain-fixture.sql: synthetic fixture, no real data, ran successfully on hosted SQL on 2026-11-30; 10 complete pairs with gain 2.00; second cohort 1 pair, gain withheld. Partial and missing exit excluded.

## Before any real data
1. Confirm controller, purposes, lawful basis, retention and deletion, international transfers, minors handling, and privacy notice; pilot participation is separate from general profile consent.
2. Validate instrument with trainer; add explicit cohort admission, versioned choice and withdrawal, time windows, and server-side phase enforcement. Current draft schema has only draft/closed cohorts and no participant access. No app grants, no self-enrolment. User deletion cascades responses; pilot-specific withdrawal procedure still needs implementation.
3. Test DDL on an isolated local database or existing authorized test environment. Check constraints (including null scores), duplicates, cohort cross-reference rejection, and absence of access for anon/authenticated/service_role; run security advisors after any hosted deployment. Do not apply schema.draft.sql as-is to production.
4. Add frontend only after test and release approval, with explicit field grants, own-row RLS, separate follow-up permission and private access. Keep auth unchanged and no Odoo student data.
5. Before reporting, define fixed eligible cohort and periods, denominators, complete-pair coverage, complementary suppression and differencing controls. Minimum ten pairs is a provisional threshold, not anonymity. No row exports to partners or investors. Store only approved disclosure-reviewed aggregates in Odoo if necessary. No causal inference.
6. Practical observed skills, attendance, employment follow-up and costs remain separate measures, out of scope for this first confidence-only prototype.

Rollback: close draft PR; no hosted schema was applied. No paid environment provisioned. 

## Scoring core
The pure TypeScript module `src/entities/impact/assessment.ts` is the only application scoring implementation. `DIGITAL_CONFIDENCE_V1` identifies the same fixed instrument stored as `digital-confidence-v1` in the SQL proposal; its eight keys follow the exact array order above. Both layers use phases `entry`, `exit`, `followup_6m`. Missing answers map to NULL, never zero. Call `pairedChange` only after matching the same participant and cohort; no storage or network access in this module. The alternative five-table schema proposal from PR #440 was superseded by `schema.draft.sql` to avoid parallel models. Run `bun run test -- src/entities/impact/assessment.test.ts`. Merging pure code and review-only SQL does not authorize applying DDL or activating a collection route.

## Phase availability projection
`src/entities/impact/phaseAvailability.ts` models UTC half-open, ordered, non-overlapping windows, active cohort, explicit admission, current notice choice, separate follow-up permission and prior submission. The module is pure, accepts an explicit clock, and does not authorize requests. Dates are supplied by the approved pilot calendar; do not infer a six-month date by adding 180 days. No actual cohort is opened. Server-side transactional enforcement, immutable versioned notice, withdrawal and own-row RLS remain mandatory before collection. No schema or permission change is included here. Run `bunx vitest run src/entities/impact/phaseAvailability.test.ts`.
