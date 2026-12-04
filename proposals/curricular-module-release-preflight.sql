-- FACODI: curricular module release preflight (read-only).
-- Run as an authorized editorial operator. Never use as a publication command.
-- A recorded decision is not proof of independent approval; the contract must
-- bind the reviewer, exact content revision, and approved association set.
WITH candidates AS MATERIALIZED (
  SELECT id,slug,metadata,source_url
  FROM facodi.learning_objects
  WHERE object_type='module' AND status='draft' AND NOT published
    AND metadata->>'curation_batch' LIKE 'ualg%'
    AND metadata->>'editorial_review_status'='approved_pending_publication'
), unit_links AS MATERIALIZED (
  SELECT m.id, count(*) AS approved_unit_links,
         count(*) FILTER (WHERE c.published AND c.status='active'
           AND u.published AND u.status='active'
           AND p.published AND p.status='active'
           AND cp.published AND cp.status='active') AS live_unit_links
  FROM candidates m
  JOIN facodi.learning_object_relations r ON r.child_object_id=m.id
    AND r.relation_type='contains' AND r.metadata->>'review_status'='approved'
  JOIN facodi.curricular_units u ON u.learning_object_id=r.parent_object_id
  JOIN facodi.courses c ON c.id=u.course_id
  JOIN facodi.learning_objects p ON p.id=u.learning_object_id AND p.object_type='curricular_unit'
  JOIN facodi.learning_objects cp ON cp.id=c.learning_object_id AND cp.object_type='course'
  GROUP BY m.id
), source_links AS MATERIALIZED (
  SELECT m.id,count(*) AS sources,
         count(*) FILTER (WHERE s.published AND s.status IN ('active','published')
           AND r.metadata->>'review_status'='approved'
           AND s.id::text=m.metadata->'source_first_assessment'->>'resource_id'
           AND s.source_url=m.source_url) AS primary_approved_live
  FROM candidates m
  JOIN facodi.learning_object_relations r ON r.parent_object_id=m.id AND r.relation_type='contains'
  JOIN facodi.learning_objects s ON s.id=r.child_object_id AND s.object_type='external_resource'
  GROUP BY m.id
), decisions AS MATERIALIZED (
  SELECT d.target_object_id,count(*) AS recorded_decisions
  FROM facodi.course_editorial_review_decisions d JOIN candidates m ON m.id=d.target_object_id
  GROUP BY d.target_object_id
)
SELECT m.slug,coalesce(u.approved_unit_links,0) approved_unit_links,
 coalesce(u.live_unit_links,0) live_unit_links,coalesce(s.sources,0) sources,
 coalesce(s.primary_approved_live,0) primary_approved_live,
 coalesce(d.recorded_decisions,0) recorded_decisions,
 CASE
   WHEN coalesce(u.live_unit_links,0)=0 THEN 'course_or_unit_not_live'
   WHEN coalesce(s.primary_approved_live,0)<>1 THEN 'primary_source_not_live_approved'
   WHEN coalesce(d.recorded_decisions,0)=0 THEN 'independent_decision_missing'
   ELSE 'requires_version_bound_independent_review_and_visibility_test'
 END AS next_gate
FROM candidates m LEFT JOIN unit_links u ON u.id=m.id
 LEFT JOIN source_links s ON s.id=m.id LEFT JOIN decisions d ON d.target_object_id=m.id
ORDER BY m.slug;
