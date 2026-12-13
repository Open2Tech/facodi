-- Candidate for disposable CI only; do not apply to production until reviewed.
-- Reuse the current review snapshot, including its canonical reference readiness checks.
create function facodi_culture_private.edit_cultural_path_draft_v1(
 p_path uuid,p_expected_snapshot jsonb,p_members jsonb
) returns jsonb language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); before_edit jsonb; after_edit jsonb; n integer;
begin
 if actor is null or not coalesce(facodi.is_facodi_editor(),false)
    or coalesce(auth.jwt()->>'is_anonymous','false')='true' then
   raise exception using errcode='42501',message='culture_editor_required';
 end if;
 if p_path is null or p_expected_snapshot is null or jsonb_typeof(p_members) is distinct from 'array' then
   raise exception using errcode='22023',message='culture_path_members_invalid';
 end if;
 n:=jsonb_array_length(p_members);
 if n not between 1 and 200 then
   raise exception using errcode='22023',message='culture_path_members_invalid';
 end if;
 if exists(select 1 from jsonb_array_elements(p_members) m
   where jsonb_typeof(m) is distinct from 'object'
    or jsonb_typeof(m->'video_id') is distinct from 'string'
    or coalesce(m->>'video_id','') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    or jsonb_typeof(m->'activity') is distinct from 'string'
    or coalesce(char_length(btrim(m->>'activity')),0) not between 1 and 2000) then
   raise exception using errcode='22023',message='culture_path_members_invalid';
 end if;
 if (select count(distinct (m->>'video_id')::uuid) from jsonb_array_elements(p_members) m)<>n
    or exists(select 1 from jsonb_array_elements(p_members) m where (m->>'video_id')::uuid=p_path) then
   raise exception using errcode='22023',message='culture_path_members_invalid';
 end if;
 -- Same lock order as release/withdrawal: union of old and proposed videos, then path.
 perform child.id from facodi.learning_objects child
 where child.id in (select (m->>'video_id')::uuid from jsonb_array_elements(p_members) m)
   or exists(select 1 from facodi.learning_object_relations rel where rel.parent_object_id=p_path
     and rel.child_object_id=child.id and rel.relation_type='contains')
 order by child.id for update;
 perform p.id from facodi.learning_objects p where p.id=p_path and p.object_type='playlist'
   and p.slug like 'cultura-percurso-%' and p.metadata->>'batch'='culture-paths-pilot-v1'
   and p.metadata#>>'{culture_path,version}'='1'
   and p.metadata->>'playlist_type'='facodi_owned_editorial_sequence'
   and nullif(p.metadata->>'canonical_playlist_slug','') is null
   and p.status='draft' and not p.published for update;
 if not found or exists(select 1 from facodi_culture_private.path_decisions where path_id=p_path) then
   raise exception using errcode='PT409',message='culture_path_conflict';
 end if;
 perform rel.id from facodi.learning_object_relations rel where rel.parent_object_id=p_path
   and rel.relation_type='contains' order by rel.id for update;
 before_edit:=facodi.get_cultural_path_review_v1(p_path);
 if before_edit is distinct from p_expected_snapshot
   or exists(select 1 from facodi.learning_object_relations rel where rel.parent_object_id=p_path
      and rel.relation_type='contains' and (
       rel.created_by_mechanism is distinct from 'culture_editorial_draft_intake'
       or rel.metadata->>'batch' is distinct from 'culture-paths-pilot-v1'
       or rel.metadata->>'review_status' is distinct from 'pending'
       or rel.metadata->>'review_scope' is distinct from 'proposed_pending_editorial_review')) then
   raise exception using errcode='PT409',message='culture_path_conflict';
 end if;
 if (select count(*) from facodi.learning_objects c
      where c.id in (select (m->>'video_id')::uuid from jsonb_array_elements(p_members) m)
      and c.object_type='video' and c.published and c.status='active')<>n then
   raise exception using errcode='PT409',message='culture_path_member_not_ready';
 end if;
 -- Draft manifest only: no approval or publication is possible through this function.
 delete from facodi.learning_object_relations where parent_object_id=p_path and relation_type='contains';
 insert into facodi.learning_object_relations(id,parent_object_id,child_object_id,relation_type,position,created_by_mechanism,created_by,metadata)
 select gen_random_uuid(),p_path,(m->>'video_id')::uuid,'contains',ord::integer,
   'culture_editorial_draft_intake',actor,jsonb_build_object(
   'batch','culture-paths-pilot-v1','review_status','pending',
   'review_scope','proposed_pending_editorial_review','proposed_editorial_activity',btrim(m->>'activity'))
 from jsonb_array_elements(p_members) with ordinality as items(m,ord);
 update facodi.learning_objects set created_by=coalesce(created_by,actor),updated_at=clock_timestamp()
 where id=p_path and status='draft' and not published;
 after_edit:=facodi.get_cultural_path_review_v1(p_path);
 -- Reuse the existing single source of truth; an invalid candidate rolls back the entire edit.
 if after_edit->>'published' is distinct from 'false' or after_edit->>'status' is distinct from 'draft'
   or jsonb_array_length(after_edit->'members') is distinct from n
   or exists(select 1 from jsonb_array_elements(after_edit->'members') m where m->>'ready' is distinct from 'true'
      or m->>'review_status' is distinct from 'pending')
   or after_edit->>'eligible' is distinct from 'false' then
   raise exception using errcode='PT409',message='culture_path_member_not_ready';
 end if;
 return after_edit;
end $$;

create function facodi.edit_cultural_path_draft_v1(p_path uuid,p_expected_snapshot jsonb,p_members jsonb)
returns jsonb language sql security invoker set search_path='' as $$
 select facodi_culture_private.edit_cultural_path_draft_v1($1,$2,$3)
$$;
revoke all on function facodi.edit_cultural_path_draft_v1(uuid,jsonb,jsonb),
 facodi_culture_private.edit_cultural_path_draft_v1(uuid,jsonb,jsonb) from public,anon,authenticated,service_role;
grant execute on function facodi.edit_cultural_path_draft_v1(uuid,jsonb,jsonb),
 facodi_culture_private.edit_cultural_path_draft_v1(uuid,jsonb,jsonb) to authenticated;
