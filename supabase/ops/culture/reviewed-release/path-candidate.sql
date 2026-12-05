-- Cultural path publication, bounded to the existing pilot. Install only after CI.
-- Reuse the native editorial sequence read contract; no curriculum or credit approval.
create table facodi_culture_private.path_decisions (
 id uuid primary key default gen_random_uuid(),
 path_id uuid not null references facodi.learning_objects(id),
 actor_id uuid,
 decision text not null check (decision in ('publish','withdraw')),
 note text not null,
 snapshot jsonb not null,
 created_at timestamptz not null default now(),
 unique(path_id,decision)
);
alter table facodi_culture_private.path_decisions enable row level security;
revoke all on facodi_culture_private.path_decisions from public,anon,authenticated,service_role;

create function facodi_culture_private.guard_path_write() returns trigger
language plpgsql security invoker set search_path='' as $$
declare old_path boolean:=false; new_path boolean:=false;
begin
 if current_user not in ('anon','authenticated','service_role') then
   if tg_op='DELETE' then return old; end if;
   return new;
 end if;
 if tg_table_name='learning_objects' then
   if tg_op<>'INSERT' then
     old_path:=coalesce(old.metadata->>'batch'='culture-paths-pilot-v1',false)
       or coalesce(old.slug like 'cultura-percurso-%',false);
   end if;
   if tg_op<>'DELETE' then
     new_path:=coalesce(new.metadata->>'batch'='culture-paths-pilot-v1',false)
       or coalesce(new.slug like 'cultura-percurso-%',false);
   end if;
   if old_path or new_path then
     if tg_op<>'UPDATE' then raise exception using errcode='42501',message='culture_path_direct_write_forbidden'; end if;
     -- Only ordinary editorial text edits are allowed on pilot drafts.
     if not (old_path and new_path) or old.status<>'draft' or old.published
       or (to_jsonb(new)-array['title','description','objectives','tags','language','updated_at'])
          is distinct from (to_jsonb(old)-array['title','description','objectives','tags','language','updated_at'])
     then raise exception using errcode='42501',message='culture_path_direct_write_forbidden'; end if;
   end if;
 else
   if tg_op<>'INSERT' then
     old_path:=coalesce(old.metadata->>'batch'='culture-paths-pilot-v1',false)
       or exists(select 1 from facodi.learning_objects p where p.id in (old.parent_object_id,old.child_object_id)
         and (p.metadata->>'batch'='culture-paths-pilot-v1' or p.slug like 'cultura-percurso-%'));
   end if;
   if tg_op<>'DELETE' then
     new_path:=coalesce(new.metadata->>'batch'='culture-paths-pilot-v1',false)
       or exists(select 1 from facodi.learning_objects p where p.id in (new.parent_object_id,new.child_object_id)
         and (p.metadata->>'batch'='culture-paths-pilot-v1' or p.slug like 'cultura-percurso-%'));
   end if;
   -- Membership is the bounded pilot manifest; no direct approval/reorder/identity rewrite.
   if old_path or new_path then raise exception using errcode='42501',message='culture_path_direct_write_forbidden'; end if;
 end if;
 if tg_op='DELETE' then return old; end if;
 return new;
end $$;
revoke all on function facodi_culture_private.guard_path_write() from public,anon,authenticated,service_role;
create trigger culture_path_write_boundary before insert or update or delete on facodi.learning_objects
 for each row execute function facodi_culture_private.guard_path_write();
create trigger culture_path_write_boundary before insert or update or delete on facodi.learning_object_relations
 for each row execute function facodi_culture_private.guard_path_write();

-- Exact, version-bound editorial snapshot; the original receipts stay private.
create function facodi.get_cultural_path_review_v1(p_path uuid) returns jsonb
language plpgsql stable security invoker set search_path='' as $$
declare actor uuid:=auth.uid(); result jsonb;
begin
 if actor is null or not coalesce(facodi.is_facodi_editor(),false)
    or coalesce(auth.jwt()->>'is_anonymous','false')='true' then
   raise exception using errcode='42501',message='culture_editor_required';
 end if;
 select jsonb_build_object(
   'id',p.id,'slug',p.slug,'title',p.title,'description',p.description,
   'objectives',p.objectives,'design',p.metadata->'facodi_learning_design',
   'updated_at',p.updated_at,'status',p.status,'published',p.published,
   'eligible',coalesce(p.status='draft' and not p.published and p.created_by is distinct from actor
     and p.metadata#>>'{culture_path,version}'='1'
     and p.metadata->>'playlist_type'='facodi_owned_editorial_sequence'
     and nullif(p.metadata->>'canonical_playlist_slug','') is null
     and m.n between 1 and 200 and m.n=m.distinct_relations and m.n=m.distinct_positions
     and m.first_position=1 and m.last_position=m.n and m.all_ready and m.all_pending,false),
   'members',coalesce(m.members,'[]'::jsonb))
 into result
 from facodi.learning_objects p
 cross join lateral (
   select count(*) n,count(distinct rr.id) distinct_relations,count(distinct rr.position) distinct_positions,
    min(rr.position) first_position,max(rr.position) last_position,
    bool_and(rr.ready) all_ready,bool_and(rr.pending) all_pending,
    jsonb_agg(jsonb_build_object(
      'relation_id',rr.id,'position',rr.position,'relation_updated_at',rr.relation_updated_at,
      'review_status',rr.review_status,'activity',rr.activity,
      'video_id',rr.video_id,'title',rr.title,'source_url',rr.source_url,
      'object_updated_at',rr.object_updated_at,'canonical_id',rr.canonical_id,
      'canonical_updated_at',rr.canonical_updated_at,'ready',rr.ready
    ) order by rr.position,rr.id,rr.canonical_id) members
   from (
     select rel.id,rel.position,rel.updated_at relation_updated_at,
       rel.metadata->>'review_status' review_status,
       coalesce(rel.metadata->>'editorial_activity',rel.metadata->>'proposed_editorial_activity') activity,
       child.id video_id,child.title,child.source_url,child.updated_at object_updated_at,
       y.id canonical_id,y.updated_at canonical_updated_at,
       coalesce(child.object_type='video' and child.published and child.status='active'
         and child.source_type='tube' and child.metadata#>>'{culture,batch}'='culture-pilot-v1'
         and child.metadata->>'culture_release_contract'='reviewed_video_v1'
         and child.metadata->>'publication_scope'='original_youtube_reference'
         and y.status='published' and y.youtube_video_id=child.source_id and y.canonical_url=child.source_url
         and (select count(*) from facodi.youtube_videos yy where yy.learning_object_id=child.id)=1
         and (select count(*) from facodi.external_sources s where s.learning_object_id=child.id
             and s.metadata->>'culture_batch'='culture-pilot-v1' and s.metadata->>'origin'='tube-o2')=1
         and exists(select 1 from facodi.external_sources s where s.learning_object_id=child.id
             and s.metadata->>'culture_batch'='culture-pilot-v1' and s.metadata->>'origin'='tube-o2'
             and s.metadata#>>'{culture_release_receipt_v1,decision}'='publish_original_reference'
             and s.metadata#>>'{culture_release_receipt_v1,object_id}'=child.id::text
             and s.metadata#>>'{culture_release_receipt_v1,video_id}'=y.id::text
             and s.metadata#>>'{culture_release_receipt_v1,youtube_id}'=child.source_id
             and nullif(s.metadata#>>'{culture_release_receipt_v1,id}','') is not null
             and not s.metadata?'culture_withdrawal_receipt_v1'),false) ready,
       coalesce(rel.created_by is distinct from actor
         and rel.created_by_mechanism='culture_editorial_draft_intake'
         and rel.metadata->>'batch'='culture-paths-pilot-v1'
         and rel.metadata->>'review_status'='pending'
         and rel.metadata->>'review_scope'='proposed_pending_editorial_review'
         and nullif(btrim(rel.metadata->>'proposed_editorial_activity'),'') is not null,false) pending
     from facodi.learning_object_relations rel
     join facodi.learning_objects child on child.id=rel.child_object_id
     left join facodi.youtube_videos y on y.learning_object_id=child.id
     where rel.parent_object_id=p.id and rel.relation_type='contains'
   ) rr
 ) m
 where p.id=p_path and p.object_type='playlist' and p.slug like 'cultura-percurso-%'
   and p.metadata->>'batch'='culture-paths-pilot-v1';
 if result is null then raise exception using errcode='PT409',message='culture_path_conflict'; end if;
 return result;
end $$;

create function facodi.list_cultural_path_review_v1() returns jsonb
language plpgsql stable security invoker set search_path='' as $$
declare result jsonb;
begin
 if auth.uid() is null or not coalesce(facodi.is_facodi_editor(),false)
    or coalesce(auth.jwt()->>'is_anonymous','false')='true' then
   raise exception using errcode='42501',message='culture_editor_required';
 end if;
 select coalesce(jsonb_agg(facodi.get_cultural_path_review_v1(p.id) order by p.title,p.id),'[]'::jsonb)
 into result from facodi.learning_objects p
 where p.object_type='playlist' and p.slug like 'cultura-percurso-%'
   and p.metadata->>'batch'='culture-paths-pilot-v1';
 return result;
end $$;

create function facodi_culture_private.release_reviewed_cultural_path_v1(
 p_path uuid,p_expected_snapshot jsonb,p_review jsonb,p_note text
) returns uuid language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); snap jsonb; receipt uuid:=gen_random_uuid(); changed integer;
begin
 if actor is null or not coalesce(facodi.is_facodi_editor(),false)
    or coalesce(auth.jwt()->>'is_anonymous','false')='true' then
   raise exception using errcode='42501',message='culture_editor_required';
 end if;
 if p_path is null or p_expected_snapshot is null or p_note is null
   or char_length(btrim(p_note)) not between 20 and 2000
   or not coalesce(p_review @> '{"order_checked":true,"activities_checked":true,"scope_checked":true,"independent_review_attested":true}'::jsonb,false)
 then raise exception using errcode='22023',message='culture_path_review_required'; end if;
 -- Lock member objects before the path; child withdrawal follows the same order.
 perform child.id from facodi.learning_objects child
 where exists(select 1 from facodi.learning_object_relations rel where rel.parent_object_id=p_path
    and rel.child_object_id=child.id and rel.relation_type='contains')
 order by child.id for update;
 perform p.id from facodi.learning_objects p where p.id=p_path and p.object_type='playlist'
   and p.metadata->>'batch'='culture-paths-pilot-v1' for update;
 if not found then raise exception using errcode='PT409',message='culture_path_conflict'; end if;
 perform rel.id from facodi.learning_object_relations rel where rel.parent_object_id=p_path
   and rel.relation_type='contains' order by rel.id for update;
 snap:=facodi.get_cultural_path_review_v1(p_path);
 if snap is distinct from p_expected_snapshot or snap->>'eligible' is distinct from 'true'
 then raise exception using errcode='PT409',message='culture_path_conflict'; end if;
 insert into facodi_culture_private.path_decisions(id,path_id,actor_id,decision,note,snapshot)
 values(receipt,p_path,actor,'publish',btrim(p_note),snap||jsonb_build_object('review',p_review));
 update facodi.learning_object_relations rel set metadata=rel.metadata||jsonb_build_object(
   'review_status','approved','review_scope','title_and_channel_only',
   'culture_path_review_scope','reviewed_cultural_path_v1','culture_path_receipt_id',receipt,
   'editorial_activity',rel.metadata->>'proposed_editorial_activity')
 where rel.parent_object_id=p_path and rel.relation_type='contains';
 get diagnostics changed=row_count;
 if changed<>jsonb_array_length(snap->'members') then raise exception using errcode='PT409',message='culture_path_conflict'; end if;
 update facodi.learning_objects set status='active',published=true,
   metadata=metadata||jsonb_build_object('culture_path_release_contract','reviewed_cultural_path_v1',
     'culture_path_receipt_id',receipt,'review_scope','reviewed_cultural_path_v1')
 where id=p_path and status='draft' and not published;
 get diagnostics changed=row_count;
 if changed<>1 then raise exception using errcode='PT409',message='culture_path_conflict'; end if;
 return receipt;
end $$;

create function facodi_culture_private.withdraw_reviewed_cultural_path_v1(
 p_path uuid,p_expected_snapshot jsonb,p_note text,p_confirm boolean
) returns uuid language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); snap jsonb; receipt uuid:=gen_random_uuid(); changed integer;
begin
 if actor is null or not coalesce(facodi.is_facodi_editor(),false)
    or coalesce(auth.jwt()->>'is_anonymous','false')='true' then
   raise exception using errcode='42501',message='culture_editor_required';
 end if;
 if p_path is null or p_expected_snapshot is null or p_confirm is distinct from true
   or p_note is null or char_length(btrim(p_note)) not between 20 and 2000
 then raise exception using errcode='22023',message='culture_path_review_required'; end if;
 perform p.id from facodi.learning_objects p where p.id=p_path and p.object_type='playlist'
   and p.metadata->>'batch'='culture-paths-pilot-v1' for update;
 if not found then raise exception using errcode='PT409',message='culture_path_conflict'; end if;
 snap:=facodi.get_cultural_path_review_v1(p_path);
 if snap is distinct from p_expected_snapshot or snap->>'published' is distinct from 'true'
   or snap->>'status' is distinct from 'active'
   or not exists(select 1 from facodi_culture_private.path_decisions where path_id=p_path and decision='publish')
 then raise exception using errcode='PT409',message='culture_path_conflict'; end if;
 insert into facodi_culture_private.path_decisions(id,path_id,actor_id,decision,note,snapshot)
 values(receipt,p_path,actor,'withdraw',btrim(p_note),snap);
 update facodi.learning_objects set status='archived',published=false where id=p_path and published and status='active';
 get diagnostics changed=row_count;
 if changed<>1 then raise exception using errcode='PT409',message='culture_path_conflict'; end if;
 return receipt;
end $$;

create function facodi.release_reviewed_cultural_path_v1(p_path uuid,p_expected_snapshot jsonb,p_review jsonb,p_note text)
returns uuid language sql security invoker set search_path='' as $$
 select facodi_culture_private.release_reviewed_cultural_path_v1($1,$2,$3,$4)
$$;
create function facodi.withdraw_reviewed_cultural_path_v1(p_path uuid,p_expected_snapshot jsonb,p_note text,p_confirm boolean)
returns uuid language sql security invoker set search_path='' as $$
 select facodi_culture_private.withdraw_reviewed_cultural_path_v1($1,$2,$3,$4)
$$;

-- If a reviewed video leaves the public catalogue, withdraw every affected released
-- pilot path atomically rather than exposing a partially reviewed sequence.
create function facodi_culture_private.withdraw_paths_for_video() returns trigger
language plpgsql security definer set search_path='' as $$
declare affected uuid;
begin
 if old.object_type='video' and old.published and old.status='active'
   and (not new.published or new.status<>'active') then
   for affected in
     update facodi.learning_objects p set published=false,status='archived'
     where p.object_type='playlist' and p.published and p.status='active'
       and p.metadata->>'batch'='culture-paths-pilot-v1'
       and p.metadata->>'culture_path_release_contract'='reviewed_cultural_path_v1'
       and exists(select 1 from facodi.learning_object_relations r where r.parent_object_id=p.id
         and r.child_object_id=old.id and r.relation_type='contains')
     returning p.id
   loop
     insert into facodi_culture_private.path_decisions(path_id,actor_id,decision,note,snapshot)
       values(affected,auth.uid(),'withdraw','Automatic withdrawal: reviewed member is no longer public.',
         jsonb_build_object('trigger','member_withdrawal','video_id',old.id,'previous_status',old.status,'new_status',new.status));
   end loop;
 end if;
 return new;
end $$;
revoke all on function facodi_culture_private.withdraw_paths_for_video() from public,anon,authenticated,service_role;
create trigger culture_path_member_withdrawal after update of published,status on facodi.learning_objects
 for each row execute function facodi_culture_private.withdraw_paths_for_video();

revoke all on function facodi.get_cultural_path_review_v1(uuid),facodi.list_cultural_path_review_v1(),
 facodi.release_reviewed_cultural_path_v1(uuid,jsonb,jsonb,text),
 facodi.withdraw_reviewed_cultural_path_v1(uuid,jsonb,text,boolean),
 facodi_culture_private.release_reviewed_cultural_path_v1(uuid,jsonb,jsonb,text),
 facodi_culture_private.withdraw_reviewed_cultural_path_v1(uuid,jsonb,text,boolean)
 from public,anon,authenticated,service_role;
grant execute on function facodi.get_cultural_path_review_v1(uuid),facodi.list_cultural_path_review_v1(),
 facodi.release_reviewed_cultural_path_v1(uuid,jsonb,jsonb,text),
 facodi.withdraw_reviewed_cultural_path_v1(uuid,jsonb,text,boolean),
 facodi_culture_private.release_reviewed_cultural_path_v1(uuid,jsonb,jsonb,text),
 facodi_culture_private.withdraw_reviewed_cultural_path_v1(uuid,jsonb,text,boolean) to authenticated;
