# Educational Coverage Center (v1)

Access: /dashboard?view=coverage (editor/admin). No learner data or frontend Odoo calls. Uses a role-gated read-only RPC, reusing kf_curricular_depth_rows_v1 and the live editorial role guard. The UI distinguishes unmeasured units from zero materials; course rows include published courses without units. Scope filters affect curricular metrics only; inventory is global.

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
