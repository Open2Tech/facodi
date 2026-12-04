-- Lift the exact batch predicates of the UAlg reuse policy functions into the
-- CASE guards so anon reads skip the function call for unrelated relations.
-- Visibility is unchanged (verified: identical anon row count and id hash).
alter policy facodi_public_read_ualg_20261203_approved_links on facodi.learning_object_relations
using (
  case
    when relation_type = 'contains'
      and metadata->>'review_status' = 'approved'
      and (
        metadata->>'curation_batch' = any (array['ualg_reuse_20261203_r2', 'ualg_reuse_20261203_r3', 'ualg_reuse_20261203_r4'])
        or metadata->>'review_batch' = 'ualg_reuse_20261203_r3'
        or metadata->>'batch' = 'facodi_university_depth_20261204_r63_resume'
      )
    then facodi_relation_policy.facodi_public_read_ualg_20261203_approved_links(parent_object_id, child_object_id, relation_type, created_by_mechanism, metadata)
    else false
  end
);

alter policy facodi_public_read_ualg_tourism_20261203_approved on facodi.learning_object_relations
using (
  case
    when relation_type = 'contains'
      and metadata->>'review_status' = 'approved'
      and (
        metadata->>'review_batch' = any (array['ualg_tourism_reuse_20261203_r4', 'ualg_tourism_reuse_20261203_r6'])
        or metadata->>'curation_batch' = 'ualg_tourism_reuse_20261203_r5'
      )
    then facodi_relation_policy.facodi_public_read_ualg_tourism_20261203_approved(parent_object_id, child_object_id, relation_type, created_by_mechanism, metadata)
    else false
  end
);
