set local lock_timeout='1s'; set local statement_timeout='5s';
DO $guard$ begin if md5(pg_get_functiondef('facodi.list_public_editorial_sequence_page_v1(text,uuid,integer)'::regprocedure)) <> '5c0a82e8f8975c20e1ea1b505b8bcdaf' then raise exception 'Sequence contract changed'; end if; end $guard$;
-- Bounded directory for global search, without counting or loading video covers. Retains caller RLS.
create function facodi.list_public_editorial_sequence_directory_page_v1(p_after_title text default null,p_after_id uuid default null,p_limit integer default 50) returns table(playlist_id uuid,playlist_slug text,playlist_title text,playlist_description text,language text,unit_codes text[]) language plpgsql stable security invoker set search_path=facodi,pg_temp set plan_cache_mode=force_custom_plan as $dir$ begin if (p_after_title is null) <> (p_after_id is null) then raise exception 'Both cursor fields are required' using errcode='22023'; end if; return query with candidates as materialized (select pl.id,pl.slug,pl.title,pl.description,pl.language from facodi.learning_objects pl where pl.object_type = 'playlist' and pl.published and pl.status = 'active'
    and pl.metadata->>'playlist_type' = 'facodi_owned_editorial_sequence'
    and nullif(pl.metadata->>'canonical_playlist_slug','') IS NULL




 and (p_after_id is null or (pl.title,pl.id) > (p_after_title,p_after_id)) order by pl.title,pl.id limit greatest(1,least(coalesce(p_limit,50),50))), uc as materialized (select pl.id, array_agg(distinct u.code order by u.code) codes 
    from candidates pl join facodi.learning_object_relations rel on rel.child_object_id=pl.id
    join facodi.curricular_units u on u.learning_object_id = rel.parent_object_id
    join facodi.courses c on c.id = u.course_id
    where rel.relation_type = 'contains'
      and (
        (rel.metadata->>'review_status' = 'approved' and (rel.metadata->>'review_scope' = 'title_and_channel_only' or rel.created_by_mechanism = 'existing_public_playlist_mapping'))
        or ((rel.created_by_mechanism='curricular_content_reuse_v1'
 and rel.metadata->>'basis' in ('same_institution_code_title','reviewed_shared_curricular_topics')
 and exists (
 select 1 from facodi.curricular_units tu
 join facodi.courses tc on tc.id=tu.course_id
 join facodi.curricular_units du on du.learning_object_id::text=rel.metadata->>'donor_object_id'
 join facodi.courses dc on dc.id=du.course_id
 join facodi.learning_objects tp on tp.id=tu.learning_object_id
 join facodi.learning_objects dp on dp.id=du.learning_object_id
 where tu.learning_object_id=rel.parent_object_id and du.id<>tu.id
 and tu.code=rel.metadata->>'target_unit_code'
 and du.code=rel.metadata->>'donor_unit_code' and dc.slug=rel.metadata->>'donor_course'
 and lower(btrim(tu.title))=lower(btrim(du.title))
 and nullif(btrim(tc.institution),'') is not null and tc.institution=dc.institution
 and (rel.metadata->>'basis'='reviewed_shared_curricular_topics' or tu.code=du.code)
 and tu.published and du.published and tc.published and dc.published and tp.published and dp.published
 and tu.status='active' and du.status='active' and tc.status='active' and dc.status='active' and tp.status='active' and dp.status='active'
 )) and exists (
          select 1 from facodi.learning_object_relations donor
          where donor.parent_object_id::text=rel.metadata->>'donor_object_id'
            and donor.child_object_id=rel.child_object_id and donor.relation_type='contains'
            and donor.metadata->>'review_status'='approved'
            and (donor.metadata->>'review_scope' in ('title_and_channel_only','uc_programme_topic_match') or donor.created_by_mechanism='existing_public_playlist_mapping')
        ))
      )
      and u.published and u.status = 'active' and c.published and c.status = 'active' group by pl.id) select pl.*,coalesce(uc.codes,'{}'::text[]) from candidates pl left join uc on uc.id=pl.id order by pl.title,pl.id; end; $dir$;
revoke all on function facodi.list_public_editorial_sequence_directory_page_v1(text,uuid,integer) from public;
grant execute on function facodi.list_public_editorial_sequence_directory_page_v1(text,uuid,integer) to anon,authenticated;
