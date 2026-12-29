# Educational Coverage Center (v1)

Access: /dashboard?view=coverage (editor/admin). No learner data or frontend Odoo calls. Uses a role-gated read-only RPC, reusing kf_curricular_depth_rows_v1 and the live editorial role guard. The UI distinguishes unmeasured units from zero materials; course rows include published courses without units. Scope filters affect curricular metrics only; inventory is global.

## Shared public coverage contract

`facodi.public_unit_coverage_v1` is the stable read-only contract for external
catalogue consumers. It delegates to the existing RLS-aware
`facodi.course_unit_content_coverage` view; it does not calculate or persist a
second metric. The contract is available to `anon` and `authenticated` with
caller RLS intact. It reports published-unit course and unit identifiers,
year/semester and existing curricular dimensions, plus the canonical counts
of approved, visible videos, external resources and collections. This includes
any playlist-derived video coverage already admitted by the source view.

`coverage_status` is limited to the presence of videos and external-resource
readings. A zero there does not establish that the unit has no other resource
type, lacks curricular alignment, or is pedagogically incomplete. Collection
counts remain independent and do not change that status. The contract is live,
not a historical snapshot; it makes no quality or adequacy claim.

## Public relation source of truth

Material counts in `kf_curricular_depth_rows_v1`, and therefore the coverage
center, triage and reuse discovery, derive from
`facodi.public_learning_object_relations_v1`. That view is generated from the
live anon/PUBLIC read policies on `learning_object_relations`, so a relation
counts exactly when an anonymous visitor can see it on the unit page. An event
trigger regenerates it on `CREATE`, `ALTER` or `DROP POLICY`; it is readable
only by `service_role` and definer functions. Children count when published
with status `active` or `published`, matching the catalogue rule.

The previous hand-copied filter mirrored only part of the policies and
reported 184 published units with zero materials; the policy-derived source
reports 83 (2026-12-19, 1,775 units, materials 16,316 → 18,223), matching
anonymous Data API checks on the 101 corrected units.

Approved resource suggestions that hit an existing relation hidden from the
public (for example, a historical batch never admitted by a policy) are
promoted with `promote_hidden_relation_v1`, which records the previous
mechanism and metadata. An existing rejected relation sends the suggestion back
to review instead of reporting it as published.

## Depth snapshot for the dashboard

The summary RPC reads `facodi.kf_curricular_depth_snapshot`, a private cache of
`kf_curricular_depth_rows_v1` (one row per published unit, no history). The
dashboard renders the summary immediately and calls
`kf_refresh_curricular_depth_snapshot_v1()` alongside it, refetching once only
when the refresh returns a newer measurement. The refresh recomputes only when
older than 10 minutes (minimum 1 minute), skips when
another refresh holds the advisory lock, and requires an editor or
`service_role`. There is no scheduled job. The payload adds
`depth_measured_at`, shown as the observation time and used for CSV exports;
other sections stay live. Before the cache the summary exceeded the 8 s
authenticated timeout on most cold calls (57014); with identical output it
measured 1.1 s warm and 5.4 s cold on 2026-12-19. The retired YouTube audit
worker no longer triggers a full scan of `cron.job_run_details` while inactive;
its 24-hour run counts are reported only while the job is active.
After release the refresh itself took 1.3 s in SQL but 2–8.6 s through the Data
API (one 57014), so it no longer blocks the summary (2.3–3.5 s, HTTP 200).

The Control Center's existing `get_public_unit_coverage_v1()` is a separate,
backward-compatible contract that counts approved published child objects
across more types, including modules, playlists and documents. Its `resources`
total and the Control Center's `< 3` grouping are not comparable to this
contract's video/reading/collection counts, and neither count nor threshold
measures pedagogical quality. The existing editor Coverage Center uses a
third, explicitly editorial depth model from `kf_curricular_depth_rows_v1`;
it must not be presented as the same public metric. Consumers should choose
the contract that matches their purpose instead of combining these measures.

Production read-only audit on 2026-12-19 found 1,775 public units in both
public views. The Control Center contract reported 16,443 associations and 51
units with no associated objects in its broader type scope. The FACODI public
coverage source reported 9,664 video/reading/collection associations and 192
units with none of those measured types. The difference is expected from the
distinct resource scopes; these figures are a point-in-time audit, not a
historical trend or quality comparison. Contract regression checks are in
`supabase/tests/public_unit_coverage_contract.sql`.

The anonymous full-catalogue `EXPLAIN ANALYZE` took 2.51 s for 1,775 rows
against the production source view; filtering to LESTI returned 44 rows in
1.17 s. These are point-in-time observations, not latency guarantees.
Production `pg_roles.rolconfig` sets `statement_timeout=3s` for `anon`.
The management SQL session's 2-minute timeout after `SET ROLE` is not
the anonymous role default. Filter by `course_id` and paginate.

Basic coverage is not quality or proof of curriculum alignment. Counts are direct recognized relations, not unique institution-wide objects. Structured means module/document; AV means video/playlist. The editorial dimension follows the existing KF-owned nonempty sequence rule. Outcomes count actual learning_outcomes rows only. No public parent counts published materials without an incoming public contains relation, not necessarily orphans or inaccessible objects. Priorities are suggested, not authorizations. Specific modalities do not require AV for the suggested priority.

Migration applied to Supabase under name kf_educational_coverage_v1; SQL in supabase/ops/knowledge-factory/history/kf_educational_coverage_v1.sql. Refresh is manual with a 60-second client stale time. Future work: historical coverage, finer type-per-UC counts, objective mapping, source health, and independent quality evidence. Validate with an authorized editor session before calling deployment complete.

## Object type matrix

The existing depth view now exposes exact distinct direct material counts by type. The original classification and permissions are unchanged. The RPC adds nullable fields for unmeasured units; older responses remain compatible. Each cell counts UCs with a type over UCs measured for that type; summed associations may count reused objects once per UC. Zero associations are not necessarily pedagogical gaps. The Odoo mirror is not used as a coverage source because its scope differs. Applied SQL: `supabase/ops/knowledge-factory/history/kf_coverage_object_type_matrix_v1.sql`.

## Outcome provenance and historical observations

Outcome counts distinguish explicit boolean metadata flags: official_learning_outcome, teacher_validated or teacher_approved, editorial_proposal. Flags can overlap. Unclassified means none of these are true, not necessarily absent metadata or an invalid objective. Older RPC responses have unknown provenance, not zero validated outcomes. No objective-resource alignment is inferred. Global history reuses up to 30 recorded KF daily indicators with their original material/playlist definitions, independent of course filters. No synthetic observations, new scheduler or AI calls. SQL: `supabase/ops/knowledge-factory/history/kf_coverage_outcome_evidence_history_v1.sql`.

## Objective candidate signals

The canonical private depth view now includes distinct material IDs; only its recognized active direct material associations are tested. `lexical_candidate_v1` compares normalized exact objective metadata (minimum 12 characters), exact multiword topic metadata or a whole normalized topic phrase in the title (minimum 8 characters). Each objective returns a candidate count and up to three deterministic examples. This is candidate discovery, not semantic matching, source review or pedagogical approval. No writes to semantic_matches or learning_outcomes. Unknown responses are not negative measurements. The complete payload currently measures about 1.4 MB uncompressed; moving objective detail to a paged, on-demand endpoint is a follow-up before large catalog expansion. Applied SQL: `supabase/ops/knowledge-factory/history/kf_coverage_objective_candidate_signals_v1.sql`.

## Lazy objective detail rollout

The new guarded `kf_educational_coverage_summary_v1()` returns aggregate alignment counts only, and `kf_educational_coverage_unit_v1(p_unit_id)` returns details for a single measured UC (null outside the canonical scope). The legacy RPC remains available during deployment. Summary aggregation does not construct examples. Per-unit requests only run on expansion and have user- and unit-scoped query keys. Both functions require the existing live editorial role, deny anon and use a fixed search path. SQL validation: 823877 bytes raw summary, 1053 units, 114 matched objectives, 205 pairs. Migration: `supabase/ops/knowledge-factory/history/kf_coverage_lazy_objective_details_v1.sql`.

## Resource health

The summary uses the latest existing external URL check per learning object and YouTube metadata check per canonical YouTube ID (URL parsing with native-ID fallback) for distinct recognized direct video/external-resource objects. `positive` is page resolution or metadata found, never playback or current availability. `review`, `inconclusive` and `other` need attention, `unchecked` means no dated evidence in these sources. The provisional 14-day refresh threshold is independent of status. Global counts are distinct objects; scoped cards count impacted UCs, and one resource may affect several UCs. External checks are keyed by learning object, not URL version. No checks are fabricated, and no resources are removed or published. Applied SQL: `supabase/ops/knowledge-factory/history/kf_coverage_resource_health_v1.sql`.

## Resource maintenance queue

Read-only `kf_resource_maintenance_v1` provides server-paged distinct resources, scoped by course/institution, status/type filters, with up to five examples of affected units. Priority: review/inconclusive/other, then unchecked, then stale positive evidence; ties use descending impacted units/courses, oldest evidence, stable ID. A 14-day refresh threshold matches Resource Health. Queue includes only the recognized video/external-resource scope; no external checks, new missions or publishing changes. Frontend fetches on expansion, caps page at 20, uses per-user scoped cache and safe HTTP(S) links. Applied SQL: `supabase/ops/knowledge-factory/history/kf_resource_maintenance_queue_v1.sql`.

## oEmbed reconciliation

The existing KF native-ID/canonical-URL YouTube observation scope and health table are joined to the recognized video catalog by object ID and current YouTube ID. Global counts are a separate additive `youtube_oembed` field, not merged into metadata evidence or ranking. Maintenance rows expose independent current-source status, observed date and repeated-incident flag; external rows have null. Outside scope, unobserved, unverified and unavailable response remain distinct. No producer, incident threshold or recovery logic changed. SQL verified 1687 recognized videos, 866 in scope, 589 available responses, 2 unverified, 275 not checked, 821 outside scope, 0 repeated incidents; 20/20 video queue rows have an observation status. No playback/licensing claim. Migration: `supabase/ops/knowledge-factory/history/kf_coverage_oembed_reconciliation_v1.sql`.

## oEmbed expansion readiness

Read-only diagnosis of currently excluded recognized curricular videos: a published `youtube_videos` record with the exact canonical source URL and no conflicting registry/native ID corroborates identity. At the audit snapshot 812 of 821 exclusions met these criteria (187 YouTube-origin, 625 Tube-origin); nine were uncorroborated. Identity corroboration is not evidence of availability, admission or playback. Separate aggregate cron job health exposes only the named audit job and 24-hour run counts/latest success, never raw logs or commands. The existing 30-minute schedule and maximum five observations per run remain unchanged; 33/48 successful runs, 15 failures in 24 hours, nominal ceiling 240/day, observed successful-run ceiling 165/day. No scope or incident policy changes until capacity and reliability are validated. Migration: `supabase/ops/knowledge-factory/history/kf_coverage_oembed_scope_readiness_v1.sql`.

## Audit backlog and scheduling fairness

The existing bounded audit interleaves oldest due current-identity rechecks with first/changed-identity observations by queue rank; when both queues have work, the first two slots cover both. No scope, incident policy, schedule or five-observation cap changes. SQL inspection confirmed the previous NULL-first ordering starved due rechecks while first checks remained. The global backlog panel distinguishes never checked, changed identity, due, oldest due timestamp and distinct objects with latest observation in the past 24 hours/7 days. These are lower-bound distinct observations, not exact request totals or per-run historical telemetry. A live two-observation validation returned one available and one unverified response; never checked 402→401, due 2→1. Broad cron startup/timeouts were concentrated on 2026-12-02 and affect multiple jobs; root cause remains unconfirmed. Migration: `supabase/ops/knowledge-factory/history/kf_youtube_audit_fairness_backlog_v1.sql`.

## External reference maintenance pilot

The existing private `kf_production_demands` registry admits six reviewed references from batch `coverage_priority_recheck_20261203` under separate signal `external_source_health` and route `external_source_maintenance`. The existing refresh reconciles current public direct scope, current exact source URL and recorded actionable evidence. A positive observation closes the signal only when a browser landing-page check explicitly confirms direct access to the current source URL; publisher-index-only positives do not close it. Departure from scope or a source version without qualifying evidence makes a signal inactive, not proof of recovery. The existing incident timestamp changes on reopening or source-version change; SHA-256 subject/source-version/episode identity is stable across refresh. Two real refreshes produced six active signals and identical incident digest, 71 resource-unit associations (not unique units), seven unchanged modality demands. No new job, no changes to YouTube incident policy, no Odoo mission dispatch or automatic publication. The editorial dashboard shows the six active demands independently of the maintenance queue. Native consumer and positive recovery/reopen regression remain pending. Migration: `supabase/ops/knowledge-factory/history/kf_external_maintenance_pilot_v1.sql`.

## Native external maintenance task observation

The existing read-only Odoo JSON-2 integration imports bounded native task observations into the private `kf_bridge_receipts` registry, contract `external_maintenance_task_observation.v1`. Matching requires an unambiguous exact episode marker plus subject and source-version markers, project/company and native stage identity. Active and archived tasks are considered; a truncated result is rejected. Receipt identity includes episode, task, remote write date, stage and active state. A replay is idempotent. `applied` means the task observation was reconciled, not source recovery or editorial approval. The existing diagnosis outbox runner calls the reader only for fresh open external demands; its 05/35 schedule is unchanged. The Coverage Center shows the last recorded native task state (not live state), linked to the exact active incident, with no inference of recovery. Live first pull matched one task #178, inserted one receipt in 561 ms; replay matched one, inserted zero in 570 ms. Dashboard SQL verified 1/6 linked. No new native dispatch, task state mutation, recovery or publication. Migrations: `supabase/ops/knowledge-factory/history/kf_external_maintenance_task_observation_v1.sql` and `kf_external_maintenance_task_reconciliation_v1.sql`. Scheduled execution and positive recovery/reopen tests remain pending.

## Advisory modality baselines (2026-12-03)

Client-side, scoped, deterministic operational baselines use existing canonical material counts and recorded learning outcomes. Narrow title rules separate explicit choice placeholders, named Portuguese secondary-school electives, explicit internship/dissertation/project-like titles and ambiguous flagged titles. All other non-flagged units remain standard. Standard presence baseline: material, AV, editorial sequence, structured material and recorded outcomes; practice: material, structure and recorded outcomes (no mandatory AV/sequence). Choice and review profiles are unassessed, not successes or failures; missing measurement remains unknown. These provisional rules are not institution-confirmed modality, pedagogical sufficiency, scientific review, release criteria, or production-priority changes. Read-only SQL audit at implementation time: 994 standard and 33 practice met the baseline, 10 choice slots (3 without material) and 16 ambiguous titles unassessed; 1,053 canonical units total. No DB migration. The existing raw coverage and priority logic remain intact. Cards drill into each state and per-unit rows show missing criteria.

## Bounded catalogue review of ambiguous modalities (2026-12-03)

Reviewed existing catalogue summaries, recorded editorial outcomes and structured material titles for all 16 previously ambiguous units. No institutional syllabus was independently checked and no official outcomes were confirmed. Thirteen receive a provisional practice baseline recommendation (4 technical projects, 2 business simulations, 3 supervised research seminars, 4 professional education practice seminars). Investment Project, Design Seminar and Applied Economics Seminar remain unassessed pending institutional assessment/modality evidence. The bounded frontend review map is keyed by exact course slug + unit code + title; a changed title or absent measurement invalidates the recommendation. UI discloses evidence basis and links the existing institutional course plan. Raw coverage, canonical modality, production priorities, and publication remain unchanged. Current audit projection: 994 regular, 46 practice, 10 choice, 3 unresolved; 1,040 meet operational presence baseline out of 1,053. This is not a quality or academic accreditation metric.

## Choice-slot guidance audit (2026-12-03 18:20 UTC)

All ten identified slots have existing catalogue summaries explaining choice rather than a unique syllabus. Seven LESTI slots have a recognized shared institutional external reference; Biology, Civil Engineering and Mathematics Applied to Economics and Management have zero recognized direct materials, but each has a catalogue summary and institutional plan link. The bounded client-side guidance map exposes the existing orientation and distinguishes guidance from counted material. No new links are published, no eligibility or current offer is verified, no automatic baseline is assigned. Exact course/code/title identity and measured flagged choice required. No academic or backend changes. The preceding Cloudflare build failed after successful Vite/PWA compilation because the SEO snapshot RPC `list_public_editorial_sequences_v1` returned 57014 statement timeout after two retries; not a demonstrated frontend regression. Fresh CI required.

## Filtered coverage export

Indicator and matrix actions open the existing enrichment queue at the
matching scope and reset the queue's text search and page. A measured zero
can be investigated without treating unknown type counts as gaps. Opening
an objective detail under a textual-candidate filter shows only outcomes
that match that filter; it still uses the existing on-demand detail RPC
and does not assert pedagogical alignment or create a candidate. Measured
rows link to the existing resource suggestion flow with the unit preselected
after URL analysis. Submission still requires provenance and licensing
declarations and follows the existing screening and editorial rules.

The editorial Coverage Center exports the complete current filtered unit queue (not the displayed page), using only the already authorized snapshot. CSV has stable machine-readable headers, UTF-8 BOM, CRLF and quoted cells; spreadsheet formula prefixes in strings are neutralized. It includes snapshot time, filter, course/unit identities, measured coverage and material counts, evidence counts, lexical candidate signals, resource-health aggregates, advisory profile/state/missing criteria, and existing priority code. Unknown material/health/alignment fields remain blank, not zero. No learner data, additional RPC, or server storage. The exported advisory state is not pedagogical approval. UI in four locales and regression tests.

## Public coverage and Control Center reconciliation (2026-12-28)

Production, under anonymous publication policy: 1,775 public active curricular units,
1,770 with at least one visible direct material, 1,696 with at least one visible
direct playlist or module, and 19,113 distinct visible unit–material pairs.
These measure presence, not curriculum alignment, ordered lessons, playable
sources, or independent editorial approval. A playlist or module alone is not
a complete learning sequence. The legacy `get_public_unit_coverage_v1()`
remains the backward-compatible **approved direct links** aggregate, not this
visible-material indicator. Never treat an approved-only zero as proof that
the learner has no materials.

The current narrow generic-option-slot classification identifies 12 slots
without a determined syllabus; five of them have no visible direct material.
Excluding those slots, zero units have no visible direct material and 67
have no visible direct module/playlist: Agronomia (21), Engenharia Alimentar
(21), Turismo USP (16), Biblioteconomia UFES (9). These are investigation
candidates; verify official syllabi, existing structured items and reuse before
creating material. Concrete named electives remain eligible. Do not infer
approval, autocertify alignment, or generate exercises merely to raise counts.

The optional Control Center read-only bridge must consume FACODI's authoritative
functions, not redefine them during installation. Its `cc_units` view includes
only published/active units under published/active courses; the course guard
preserves existing ACLs and security barrier. Fresh migration replay creates
the schema/view without provisioning the dedicated role or grants; the optional
installer handles access. Control Center PR #11 preserves the legacy RPC and
labels its direct-approved metric accordingly. Until a common versioned
eligibility/visibility contract is implemented, the narrow choice-slot
classifier in the consumer is a temporary compatibility rule. Next: a shared,
versioned coverage projection separating eligibility, visible ordered
sequences and approved resources; compare it under the actual reader roles
before replacing any consumer.

## Curriculum eligibility: first canonical stage (2026-12-28)

`facodi.curricular_coverage_eligibility_v1(text)` is a pure, invoker-rights
classifier: `generic_choice_slot`, `eligible_for_review` or `unknown`.
The RLS-invoker `public_unit_curricular_eligibility_v1` projects only unit/course
IDs, curricular category and this triage state for published active UCs under
published active courses. This is neither official syllabus verification nor
a resource-presence or sequence-quality measurement. Named electives and
historical special-topics UCs must not be excluded merely by title keywords.
Missing/blank titles are unknown, not zero. No private learner data, cache or
new persistence. The optional dedicated Control Center role may call the pure
classifier on its existing authorized rows; it receives no underlying table
grant. REST clients can consume the public eligibility projection in batches.

Production read-only preflight: 1,775 UCs, 12 narrow generic choice slots,
1,763 other review candidates, including 188 records classified as elective.
The actual anonymous RLS includes a restrictive school-pilot fingerprint
policy in addition to publication flags: never use only those flags to count
visible material. A full catalogue per-unit ordered-graph candidate timed out
at 12s, a set-based variant at 7s, and a UFES-only candidate at the real 3s
anonymous budget. Even the legacy approved-direct RPC exceeded 3s in one
bounded read. Do not ship those heavy queries as a new public endpoint.
Next: profile scoped existing query plans and reconcile the existing private
on-demand depth projection with actual anonymous object and relation RLS;
no public materialized view, weakening policy, new scheduled refresh or
invented coverage. Eligibility is independent and deliberately cheap.

Applied production migration: `20261229004658_facodi_curricular_coverage_eligibility_v1`.
Anonymous and ordinary authenticated readback: 1,775 rows; 12 generic slots;
1,763 eligible for review; zero unknown in the current catalogue. No direct
base-table grant to the dedicated Control Center role. Keep legacy approved
counts distinct; the ordered-graph measurement remains a performance task.
