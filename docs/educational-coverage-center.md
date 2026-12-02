# Educational Coverage Center (v1)

Access: /dashboard?view=coverage (editor/admin). No learner data or frontend Odoo calls. Uses a role-gated read-only RPC, reusing kf_curricular_depth_rows_v1 and the live editorial role guard. The UI distinguishes unmeasured units from zero materials; course rows include published courses without units. Scope filters affect curricular metrics only; inventory is global.

Basic coverage is not quality or proof of curriculum alignment. Counts are direct recognized relations, not unique institution-wide objects. Structured means module/document; AV means video/playlist. The editorial dimension follows the existing KF-owned nonempty sequence rule. Outcomes count actual learning_outcomes rows only. No public parent counts published materials without an incoming public contains relation, not necessarily orphans or inaccessible objects. Priorities are suggested, not authorizations. Specific modalities do not require AV for the suggested priority.

Migration applied to Supabase under name kf_educational_coverage_v1; SQL in supabase/ops/knowledge-factory/history/kf_educational_coverage_v1.sql. Refresh is manual with a 60-second client stale time. Future work: historical coverage, finer type-per-UC counts, objective mapping, source health, and independent quality evidence. Validate with an authorized editor session before calling deployment complete.
