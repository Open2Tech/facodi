# FACODI 2027 — learner profile and impact onboarding

## Scope and release gate

The project pitch proposes free learning for students, social-impact projects and corporate training. This change prepares a voluntary questionnaire after authentication, not a second account system. The existing email/password and Google flows remain intact. Users may skip, edit or remove the optional profile without losing their account, notes, enrolments or progress.

Production database migration `20261130222209_facodi_private_learner_profiles_v1` applied to project `wvkjainfwsyiyfcmbtid` on 2026-11-30. The new table was empty after transactional tests. Tested using two existing identities internally without exposing IDs or leaving rows: own read/write/delete, cross-account read/update/insert denial, anonymous-auth denial, server-generated consent timestamp and withdrawal clearing all impact-only fields. No auth trigger or pre-existing policy changed.

**Draft release gate:** review/update the FACODI privacy notice in PT/EN/ES/FR, confirm the legal controller, contact, legal bases, retention and deletion process, processor agreements and international-transfer safeguards (project region observed us-east-2), adult self-attestation policy and the exact versioned consent text before enabling the UI. Self-attestation is not age verification. No marketing consent, financial data, exact birthdate, exact location, NIF, document number, health data or automatic eligibility scoring. Do not treat an API-supplied notice version as immutable evidence of notice delivery. The current consent timestamp is a state record, not a historical consent audit log.

The draft UI and the draft privacy notice (PT/EN/ES/FR) include the three optional context questions and a distinct opt-in for the five impact-only categories. No reporting integration is activated. Consent copy covers only learning activity after the current affirmative choice. The signup form explains that the questionnaire appears after authentication and is optional. The notice remains subject to controller, retention, transfer and minor-handling review. Validate all three workflows and run browser tests for first login, Google, skipped invitation, existing account, mobile, edit/delete, opt-out and cross-account access. Keep the draft unmerged until these gates are satisfied.

## Impact framework

- Reach: distinct accounts with learning activity, never equate total registration to a beneficiary.
- Engagement: meaningful learning activity and repeat use, with a defined period and denominator.
- Educational results: baseline and follow-up on the same competency instrument; self-rated digital confidence is not a tested skill or certification.
- Employability: optional follow-up in an explicitly enrolled pilot cohort; no causal claims without an appropriate evaluation design.
- Institution and company pilots: project/cohort scope, completion and self-reported outcomes; no individual student identity sent to Odoo or external stakeholders.

Future aggregate reporting: start with fixed single-dimension breakdowns for explicitly opted-in adults, current notice version, with disclosure controls (minimum cohort/category size proposed 10, complementary suppression, no granular cross-filters or differencing). Set the threshold and retention policy before release; aggregates are not automatically anonymous. Separate observed platform activity, self-declared responses and independently evaluated outcomes. No individual row export to investors.

## Odoo boundary

Supabase remains the exclusive learner data store. Odoo may receive only disclosure-reviewed aggregate project indicators through the existing internal reporting channel later. Institutional CRM contacts/partnerships should come from an explicit institutional inquiry, never an automatic copy of learner accounts. No new connector, cron, auth flow or Odoo user model.

## Rollback

Before release: close/revert this PR and keep the empty restricted table for later review. After launch: disable the invitation/form, stop any reporting and preserve or remove optional responses according to the agreed privacy policy and user rights; do not delete accounts or progress. Avoid destructive rollback migrations on populated tables.

## Release control after concurrent merge
PR #435 was merged before the documented release gates were closed. The production revision previously observed includes it, while the latest aggregate SQL check found zero profiles and zero opt-ins. This corrective change defaults the application collection flag `LEARNER_PROFILE_COLLECTION_ENABLED` to false: no invitation, signup prompt or new profile saves. Existing users retain own-row read, impact withdrawal and deletion. This is a reversible application-level gate, not a server-side write restriction: older cached builds or direct authenticated API clients are not blocked by this flag. No database grants, authentication or data were changed. Before changing the flag, record the controller/legal review, retention and transfer decision, minors handling, approved versioned notice, and authenticated browser tests. A subsequent migration, documented below, added the reversible server-side write gate; never revoke access to data rights or delete accounts. Revert this patch or change the flag only after these gates pass.

## Staged release (preparation only)
Stage 1 is controlled by `LEARNER_PROFILE_COLLECTION_ENABLED` and saves only learning context, primary goal and institution type if stage 2 is off. Stage 2 additionally requires `LEARNER_IMPACT_COLLECTION_ENABLED`; both flags default to false. The core-only patch omits every impact column, preserving prior choices and answers; existing users retain the explicit withdrawal and deletion paths. An impact-enabled save still validates the adult attestation and explicit choice. Both flags are application guards, not server-side policy. No new environment variables, tables, database permissions or collection activated. Before enabling stage 1, finalize the general profile notice and safeguards; before enabling stage 2, separately approve the impact purpose, adult handling, retention and notice version. Test the actual authenticated UI and API for each release state. The server-side pause described below now enforces the hold for ordinary authenticated API clients.

## Learner-facing value
The dashboard discovery shortcuts use only explicitly selected learning context and primary goal; no age, region, employment, institution type, impact consent or inferred attributes. They link to existing public catalogue sections, not ranked courses, eligibility decisions or marketing. No new collection, telemetry, database queries for the paused feature, or external transfer. Empty/unknown preferences do not produce suggestions. The panel remains hidden while the core collection flag is false. Once approved, review the educational notice to explain this use; the user can edit/delete the optional profile at /profile#learning.


## Server-side release pause (2026-12-01)
Migration `20261201004317_facodi_learner_profile_release_pause_v1` is already applied to the hosted FACODI project. It adds one security-invoker BEFORE INSERT/UPDATE trigger on the optional profile table. For ordinary authenticated/anon roles it denies INSERT and any UPDATE other than withdrawal (including a harmless repeated opt-out with unchanged core fields). Existing stamp trigger clears impact-only columns; existing owner-only SELECT/DELETE and four RLS policies are unchanged. Function EXECUTE is revoked from PUBLIC, anon and authenticated. Privileged database roles/service_role are unaffected; do not use them to collect learner data or expose them in clients. No Auth changes, new tables, grants to clients, or personal data collected.

Verification: tested the actual table in rollback-only transactions before and after deployment, using two existing identities internally with synthetic profile answers (no IDs disclosed, no account changes). PASS: ordinary authenticated creation, core editing, re-opt-in denied; other-account read denied; own read, withdrawal with impact cleanup and core preservation, deletion allowed. Recheck: 0 profiles/opt-ins; enabled trigger, 4 unchanged policies, no direct function EXECUTE for authenticated. Security advisor output had no learner-profile finding (not a complete system audit).

Release procedure: keep both application flags false. After the stage 1 governance and browser gates pass, use a reviewed forward migration to allow core-only inserts/edits without new or modified impact information, preserving withdrawal and RLS. Only after separate stage 2 approval may impact collection be enabled. Do not remove the whole database gate as a shortcut for enabling stage 1. Emergency rollback of this pause is technically `drop trigger learner_profile_release_gate on facodi.learner_profiles; drop function facodi.learner_profile_release_pause_v1();` in a new reviewed migration, but that restores direct authenticated writes, so do not execute while collection remains unapproved. No rollback has been executed.
