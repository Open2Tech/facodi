set local lock_timeout = '2s';

do $guard$
begin
  if not exists (
    select 1
    from pg_policies
    where schemaname = 'facodi'
      and tablename = 'learning_object_relations'
      and policyname = 'facodi_public_read_ualg_marine_20261203_approved'
      and permissive = 'PERMISSIVE' and cmd = 'SELECT'
      and roles::text = '{anon,authenticated}'
      and md5(qual) = '5a2d89ce3d92c853d044f19e1b625343'
  ) or md5(pg_get_functiondef(
    'facodi_relation_policy.facodi_public_read_ualg_marine_20261203_approved(uuid,uuid,text,text,jsonb)'::regprocedure
  )) <> 'be2ebf4438997bcb1b7445e1baa74776' then
    raise exception 'Unexpected marine relation policy or predicate definition';
  end if;
end;
$guard$;

-- The existing predicate already requires one of these batch/scope pairs.
-- Skip its lookups for unrelated reuse links and keep caller RLS for eligible rows.
alter policy facodi_public_read_ualg_marine_20261203_approved
  on facodi.learning_object_relations
  using (
    case when relation_type = 'contains'
      and metadata->>'review_status' = 'approved'
      and created_by_mechanism = 'curricular_content_reuse_v1'
      and (
        (metadata->>'review_batch' = 'ualg_science_engineering_20261203_r4'
          and metadata->>'review_scope' = 'module_title_and_same_code_or_explicit_topic_match')
        or (metadata->>'review_batch' = 'ualg_science_engineering_20261203_marine_r6'
          and metadata->>'review_scope' in (
            'previously_reviewed_source_and_explicit_topic_match', 'source_first_activity_outline'
          ))
      )
    then facodi_relation_policy.facodi_public_read_ualg_marine_20261203_approved(
      parent_object_id, child_object_id, relation_type, created_by_mechanism, metadata
    )
    else false
    end
  );
