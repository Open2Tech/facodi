-- Candidate: install only after disposable SQL and real Auth/PostgREST tests.
-- Existing review functions remain the only API path for pilot publication/withdrawal.
-- The privileged implementation is isolated in an unexposed schema; its original
-- explicit Auth, role, identity, timestamp, evidence and transactional checks remain.
create schema facodi_culture_private;
revoke all on schema facodi_culture_private from public, anon, authenticated, service_role;
grant usage on schema facodi_culture_private to authenticated;

alter function facodi.release_reviewed_cultural_video_v1(uuid,timestamptz,timestamptz,timestamptz,jsonb,text)
  set schema facodi_culture_private;
alter function facodi_culture_private.release_reviewed_cultural_video_v1(uuid,timestamptz,timestamptz,timestamptz,jsonb,text)
  security definer;
alter function facodi.withdraw_reviewed_cultural_video_v1(uuid,timestamptz,timestamptz,timestamptz,text,boolean)
  set schema facodi_culture_private;
alter function facodi_culture_private.withdraw_reviewed_cultural_video_v1(uuid,timestamptz,timestamptz,timestamptz,text,boolean)
  security definer;

create function facodi.release_reviewed_cultural_video_v1(
 p_object uuid,p_expected_object_updated_at timestamptz,p_expected_video_updated_at timestamptz,
 p_expected_source_updated_at timestamptz,p_review jsonb,p_note text
) returns uuid language sql security invoker set search_path = '' as $$
 select facodi_culture_private.release_reviewed_cultural_video_v1($1,$2,$3,$4,$5,$6)
$$;
create function facodi.withdraw_reviewed_cultural_video_v1(
 p_object uuid,p_expected_object_updated_at timestamptz,p_expected_video_updated_at timestamptz,
 p_expected_source_updated_at timestamptz,p_reason text,p_confirm boolean
) returns uuid language sql security invoker set search_path = '' as $$
 select facodi_culture_private.withdraw_reviewed_cultural_video_v1($1,$2,$3,$4,$5,$6)
$$;
revoke all on function facodi.release_reviewed_cultural_video_v1(uuid,timestamptz,timestamptz,timestamptz,jsonb,text) from public,anon,authenticated,service_role;
revoke all on function facodi.withdraw_reviewed_cultural_video_v1(uuid,timestamptz,timestamptz,timestamptz,text,boolean) from public,anon,authenticated,service_role;
revoke all on function facodi_culture_private.release_reviewed_cultural_video_v1(uuid,timestamptz,timestamptz,timestamptz,jsonb,text) from public,anon,authenticated,service_role;
revoke all on function facodi_culture_private.withdraw_reviewed_cultural_video_v1(uuid,timestamptz,timestamptz,timestamptz,text,boolean) from public,anon,authenticated,service_role;
grant execute on function facodi.release_reviewed_cultural_video_v1(uuid,timestamptz,timestamptz,timestamptz,jsonb,text) to authenticated;
grant execute on function facodi.withdraw_reviewed_cultural_video_v1(uuid,timestamptz,timestamptz,timestamptz,text,boolean) to authenticated;
grant execute on function facodi_culture_private.release_reviewed_cultural_video_v1(uuid,timestamptz,timestamptz,timestamptz,jsonb,text) to authenticated;
grant execute on function facodi_culture_private.withdraw_reviewed_cultural_video_v1(uuid,timestamptz,timestamptz,timestamptz,text,boolean) to authenticated;

create function facodi_culture_private.guard_pilot_write() returns trigger
language plpgsql security invoker set search_path = '' as $$
declare
 old_pilot boolean := false;
 new_pilot boolean := false;
 old_draft boolean := false;
 new_draft boolean := false;
 field text;
begin
 -- Trusted database maintenance and the checked private functions retain their
 -- existing authority. A JWT claim or request GUC cannot change current_user.
 if current_user not in ('anon','authenticated','service_role') then
   if tg_op='DELETE' then return old; end if;
   return new;
 end if;
 if tg_table_name='learning_objects' then
   if tg_op<>'INSERT' then old_pilot:=coalesce(old.metadata#>>'{culture,batch}'='culture-pilot-v1',false); end if;
   if tg_op<>'DELETE' then new_pilot:=coalesce(new.metadata#>>'{culture,batch}'='culture-pilot-v1',false); end if;
   if old_pilot or new_pilot then
     if tg_op<>'UPDATE' then raise exception using errcode='42501',message='culture_direct_write_forbidden'; end if;
     if not (old_pilot and new_pilot) or old.status is distinct from 'draft'
       or old.published is distinct from false or new.published is distinct from old.published
       or new.status is distinct from old.status or new.id is distinct from old.id
       or new.created_by is distinct from old.created_by or new.object_type is distinct from old.object_type
       or new.source_type is distinct from old.source_type or new.source_id is distinct from old.source_id
       or new.source_url is distinct from old.source_url
       or new.metadata#>'{culture,version}' is distinct from old.metadata#>'{culture,version}'
     then raise exception using errcode='42501',message='culture_direct_write_forbidden'; end if;
     foreach field in array array['culture_release_receipt_v1','culture_withdrawal_receipt_v1','culture_release_contract',
       'culture_credit','publication_scope','publication_basis','full_video_reviewed','content_license_verified','reviewer_id'] loop
       if new.metadata->field is distinct from old.metadata->field then
         raise exception using errcode='42501',message='culture_direct_write_forbidden';
       end if;
     end loop;
   end if;
 else
   if tg_op<>'INSERT' then
     select true, (o.status='draft' and not o.published) into old_pilot,old_draft
     from facodi.learning_objects o where o.id=old.learning_object_id and o.metadata#>>'{culture,batch}'='culture-pilot-v1';
     old_pilot:=coalesce(old_pilot,false) or coalesce(old.metadata->>'culture_batch'='culture-pilot-v1',false);
   end if;
   if tg_op<>'DELETE' then
     select true, (o.status='draft' and not o.published) into new_pilot,new_draft
     from facodi.learning_objects o where o.id=new.learning_object_id and o.metadata#>>'{culture,batch}'='culture-pilot-v1';
     new_pilot:=coalesce(new_pilot,false) or coalesce(new.metadata->>'culture_batch'='culture-pilot-v1',false);
   end if;
   if old_pilot or new_pilot then
     if tg_op<>'UPDATE' then raise exception using errcode='42501',message='culture_direct_write_forbidden'; end if;
     if not coalesce(old_pilot and new_pilot and old_draft and new_draft,false)
       or new.id is distinct from old.id or new.learning_object_id is distinct from old.learning_object_id
       or new.metadata->'culture_batch' is distinct from old.metadata->'culture_batch'
     then raise exception using errcode='42501',message='culture_direct_write_forbidden'; end if;
     if tg_table_name='youtube_videos' then
       if old.status is distinct from 'pending' or new.status is distinct from old.status
         or new.youtube_video_id is distinct from old.youtube_video_id or new.canonical_url is distinct from old.canonical_url
       then raise exception using errcode='42501',message='culture_direct_write_forbidden'; end if;
     else
       if old.metadata ? 'culture_release_receipt_v1' or old.metadata ? 'culture_withdrawal_receipt_v1'
         or new.metadata ? 'culture_release_receipt_v1' or new.metadata ? 'culture_withdrawal_receipt_v1'
         or new.metadata->'origin' is distinct from old.metadata->'origin'
         or new.metadata->'youtube_id' is distinct from old.metadata->'youtube_id'
       then raise exception using errcode='42501',message='culture_direct_write_forbidden'; end if;
     end if;
   end if;
 end if;
 if tg_op='DELETE' then return old; end if;
 return new;
end $$;
revoke all on function facodi_culture_private.guard_pilot_write() from public,anon,authenticated,service_role;
create trigger culture_pilot_write_boundary before insert or update or delete on facodi.learning_objects
 for each row execute function facodi_culture_private.guard_pilot_write();
create trigger culture_pilot_write_boundary before insert or update or delete on facodi.youtube_videos
 for each row execute function facodi_culture_private.guard_pilot_write();
create trigger culture_pilot_write_boundary before insert or update or delete on facodi.external_sources
 for each row execute function facodi_culture_private.guard_pilot_write();
