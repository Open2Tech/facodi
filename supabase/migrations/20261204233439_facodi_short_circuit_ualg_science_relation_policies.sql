-- Lift the review_batch predicates required by every branch of the UAlg
-- bioengineering, biotechnology and mechanical policy functions into their
-- CASE guards, so anon reads skip the function call for the other ~1,700
-- approved curricular_content_reuse_v1 relations. Visibility is unchanged
-- (verified: identical anon row count and id hash; full anon scan ~2 s -> ~1 s).
alter policy facodi_public_read_ualg_bioeng_20261203_reviewed on facodi.learning_object_relations
using (
  case
    when relation_type = 'contains'
      and metadata->>'review_status' = 'approved'
      and created_by_mechanism = 'curricular_content_reuse_v1'
      and metadata->>'review_batch' = any (array['ualg_food_agro_bioeng_20261203_bioeng_r4', 'ualg_food_agro_bioeng_20261203_bioeng_r5'])
    then facodi_relation_policy.facodi_public_read_ualg_bioeng_20261203_reviewed(parent_object_id, child_object_id, relation_type, created_by_mechanism, metadata)
    else false
  end
);

alter policy facodi_public_read_ualg_biotech_20261203_approved on facodi.learning_object_relations
using (
  case
    when relation_type = 'contains'
      and metadata->>'review_status' = 'approved'
      and created_by_mechanism = 'curricular_content_reuse_v1'
      and metadata->>'review_batch' = any (array['ualg_science_engineering_20261203_biotech_r6', 'ualg_science_engineering_20261203_r4'])
    then facodi_relation_policy.facodi_public_read_ualg_biotech_20261203_approved(parent_object_id, child_object_id, relation_type, created_by_mechanism, metadata)
    else false
  end
);

alter policy facodi_public_read_ualg_mech_20261203_approved on facodi.learning_object_relations
using (
  case
    when relation_type = 'contains'
      and metadata->>'review_status' = 'approved'
      and created_by_mechanism = 'curricular_content_reuse_v1'
      and metadata->>'review_batch' = any (array['ualg_science_engineering_20261203_mech_r6', 'ualg_science_engineering_20261203_r4'])
    then facodi_relation_policy.facodi_public_read_ualg_mech_20261203_approved(parent_object_id, child_object_id, relation_type, created_by_mechanism, metadata)
    else false
  end
);
