# FACODI Cultura — Tube O2 pilot

This bounded operational SQL is not a schema migration. Run only on the shared project after checking the manifest and reviewing the source catalogue. It reads public Tube O2 cinema collections server-side and creates draft FACODI learning objects, pending YouTube references and private provenance. The frontend only queries the existing facodi schema with the current public RLS and explicit published filters.

- Identity: canonical YouTube ID, existing `learning_objects` source key and `youtube_videos` unique key; no overwrite of existing records. Replays are safe and conflicts fail closed.
- The 20 references are candidates, not verified playback, licensed redistribution, curricular matches, or independently approved resources. Descriptions are original reflection prompts, not summaries or completed pedagogy. Never promote these merely because the source catalogue marks them public.
- Before a qualified independent editor publishes an individual object through the existing editorial workflow, confirm original source identity and rightsholder/publication context, embedding or source fallback, age suitability, factual metadata, and appropriate cultural framing. Record evidence in the existing provenance/quality workflow. Keep unresolved objects in draft. Do not assign units or count academic credit from this intake.
- On publication, the existing `published=true` + active/published status makes the resource visible on /cultura and the normal resource details page. To withdraw, use the existing archive/draft action. Pending YouTube metadata is not exposed by existing public RLS. No special roles, grants, schema changes, credentials or cron are introduced.
- Do not use the legacy tube.publish_module_to_facodi function for cultural intake. A future curricular link must follow the existing Knowledge Factory process, not this script.
- Verification: count this batch's draft/published objects, distinct YouTube IDs, linked provenance and pending video records; as anon, verify no draft appears. Repeat intake and compare identity/count; do not mutate unrelated rows.
- Run `check-sources.sql` at most once per batch of five unchecked drafts; it stores only bounded oEmbed observations in private provenance. HTTP 200 and a matching thumbnail ID do not prove full playback, licence, audience suitability or editorial approval. Repeated execution skips observed rows; investigate inconclusive results rather than silently clearing them.
- The protected /editor/culture queue displays source evidence and the review checklist, and links to the existing editorial workflow. It does not create an alternate publish action or confer any new privileges.
- Release: CI, browser/mobile visual validation, route/SEO tests and independent editorial/source review remain mandatory. No claim of automatic ongoing synchronization. Future incremental candidate batches must use explicit manifests, scoped reconciliation, review and archival rather than silent updates.

## Cultural sequence draft pilot

`draft-paths.sql` creates three unpublished FACODI-owned sequence drafts and 16 pending `contains` links to existing cultural videos. It requires the pilot identity and source observations, uses explicit ordered members, does not alter existing rows, and is replayable. Activities are proposed (`proposed_editorial_activity`), not approved. Before release, review the video references, activities, audience suitability and ordering using the existing editorial workflow; public sequence RPCs require approved relationships, active published videos and published YouTube records. Do not equate oEmbed identity with approval. No curriculum mapping, certification, or automatic release. KF resource discovery and source health already consume eligible published references; no new parallel queue is created.

`reconcile-observations.sql` copies matching, recorded oEmbed evidence into the existing canonical video metadata contract. It requires draft object, pending canonical video, exact YouTube identity, matching observed channel, and previously absent evidence. It does not publish or alter any status, title, duration, review, licence, or curricular relationship. Replays leave existing evidence unchanged.

## Publication preflight

`release-preflight.sql` reports object/video identity, publication state, provider metadata, recorded project licence and native sequence eligibility without changing data. The generic editor's publish action updates the learning object only, so it must not be used as evidence that the underlying YouTube record or sequence relations have been released. The cultural review page surfaces these discrepancies and separately displays documented producer licensing conditions. An actual independent editorial decision and a consistent release operation are still required; no review is inferred from these indicators.

## Geography maintenance

After a cultural batch is published, run `normalize-geography.sql` as a manual, scoped maintenance operation. Review the exact mapping and use a transaction with the final COMMIT replaced by ROLLBACK for a dry run. Existing country codes and studio locations are never overwritten, original labels are retained, and unknown labels are reported for editorial investigation. This only normalizes existing metadata; it neither verifies a film's nationality nor approves publication. A replay with unchanged data should report zero updated rows. No cron, schema change or automatic approval is introduced.

## Work credits

The uploading channel is never the author of a work. Imports store it as `culture_credit.publisher`; `culture_credit.attribution` only carries a rights attribution documented in `rights_observation`.

People and entities credited in a work live in `facodi.learning_object_people` (role, optional `credit_label`, mandatory `https://` `source_url`), linked to a `project_profiles` row with `relationship_kind = 'cultural_credit'`. Reuse the profile across works instead of duplicating it. Add a credit only when the original description, festival page or institutional page names the person and role; otherwise leave authorship unrecorded. Credited creators have no photo without consent, are not FACODI collaborators, and only get professional links when the original credits point to them. Never add personal profiles of minors.
