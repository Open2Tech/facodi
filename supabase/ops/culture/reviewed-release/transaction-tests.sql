-- TEST ONLY: execute after fixture and candidate in a disposable database.
begin;
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"20000000-0000-4000-8000-000000000002","app_metadata":{"role":"editor"}}',true);
do $$
declare
 obj uuid := '10000000-0000-4000-8000-000000000001';
 review jsonb := '{"identity_confirmed":true,"publisher_rights_confirmed":true,"audience_checked":true,"framing_checked":true,"original_source_access_checked":true,"independent_review_attested":true}';
 t timestamptz := '2026-01-01T00:00:00Z';
 note text := 'Synthetic test-only editorial decision.';
 receipt uuid;
begin
 -- A user-editable metadata role must not authorize the call.
 perform set_config('request.jwt.claims','{"sub":"20000000-0000-4000-8000-000000000002","user_metadata":{"role":"editor"}}',true);
 begin
   perform facodi.release_reviewed_cultural_video_v1(obj,t,t,t,review,note);
   raise exception 'noneditor accepted';
 exception when insufficient_privilege then
   if sqlerrm<>'culture_editor_required' then raise; end if;
 end;
 perform set_config('request.jwt.claims','{"sub":"20000000-0000-4000-8000-000000000002","app_metadata":{"role":"editor"},"is_anonymous":true}',true);
 begin
   perform facodi.release_reviewed_cultural_video_v1(obj,t,t,t,review,note);
   raise exception 'anonymous session accepted';
 exception when insufficient_privilege then
   if sqlerrm<>'culture_editor_required' then raise; end if;
 end;
 perform set_config('request.jwt.claims','{"sub":"20000000-0000-4000-8000-000000000001","app_metadata":{"role":"editor"}}',true);
 begin
   perform facodi.release_reviewed_cultural_video_v1(obj,t,t,t,review,note);
   raise exception 'creator accepted';
 exception when serialization_failure then
   if sqlerrm<>'culture_object_conflict' then raise; end if;
 end;
 perform set_config('request.jwt.claims','{"sub":"20000000-0000-4000-8000-000000000002","app_metadata":{"role":"editor"}}',true);
 begin
   perform facodi.release_reviewed_cultural_video_v1(obj,t,t,t,review-'audience_checked',note);
   raise exception 'incomplete review accepted';
 exception when invalid_parameter_value then
   if sqlerrm<>'culture_review_required' then raise; end if;
 end;
 begin
   perform facodi.release_reviewed_cultural_video_v1(obj,t-interval '1 second',t,t,review,note);
   raise exception 'stale object accepted';
 exception when serialization_failure then
   if sqlerrm<>'culture_object_conflict' then raise; end if;
 end;
 begin
   perform facodi.release_reviewed_cultural_video_v1(obj,t,t-interval '1 second',t,review,note);
   raise exception 'stale video accepted';
 exception when serialization_failure then
   if sqlerrm<>'culture_video_conflict' then raise; end if;
 end;
 begin
   perform facodi.release_reviewed_cultural_video_v1(obj,t,t,t-interval '1 second',review,note);
   raise exception 'stale source accepted';
 exception when serialization_failure then
   if sqlerrm<>'culture_source_conflict' then raise; end if;
 end;
 perform set_config('fixture.fail_release','yes',true);
 begin
   perform facodi.release_reviewed_cultural_video_v1(obj,t,t,t,review,note);
   raise exception 'forced failure did not propagate';
 exception when raise_exception then
   if sqlerrm<>'fixture_forced_failure' then raise; end if;
 end;
 if not exists(select 1 from facodi.learning_objects where id=obj and not published and status='draft' and updated_at=t)
    or not exists(select 1 from facodi.youtube_videos where learning_object_id=obj and status='pending' and updated_at=t)
    or not exists(select 1 from facodi.external_sources where learning_object_id=obj and not(metadata?'culture_release_receipt_v1') and updated_at=t)
 then raise exception 'partial release survived rollback'; end if;
 perform set_config('fixture.fail_release','no',true);
 receipt:=facodi.release_reviewed_cultural_video_v1(obj,t,t,t,review,note);
 if receipt is null
    or not exists(select 1 from facodi.learning_objects where id=obj and published and status='active'
       and metadata#>>'{culture_credit,attribution}'='Synthetic producer'
       and not(metadata?'culture_release_receipt_v1') and not(metadata?'reviewer_id'))
    or not exists(select 1 from facodi.youtube_videos where learning_object_id=obj and status='published')
    or not exists(select 1 from facodi.external_sources where learning_object_id=obj
       and metadata#>>'{culture_release_receipt_v1,id}'=receipt::text
       and metadata#>>'{culture_release_receipt_v1,reviewer_id}'='20000000-0000-4000-8000-000000000002')
 then raise exception 'atomic publication contract failed'; end if;
 begin
   perform facodi.release_reviewed_cultural_video_v1(obj,t,t,t,review,note);
   raise exception 'replay accepted';
 exception when serialization_failure then
   if sqlerrm<>'culture_object_conflict' then raise; end if;
 end;
end $$;
reset role;
set local role anon;
do $$
begin
 if (select count(*) from facodi.learning_objects where published and status='active')<>1
    or (select count(*) from facodi.youtube_videos where status='published')<>1
 then raise exception 'public publication unavailable'; end if;
 if has_table_privilege('anon','facodi.external_sources','SELECT') then
   raise exception 'private receipt exposed';
 end if;
end $$;
rollback;
-- Ensure the test did not leave its synthetic release persisted.
do $$ begin
 if exists(select 1 from facodi.learning_objects where published)
    or exists(select 1 from facodi.external_sources where metadata?'culture_release_receipt_v1')
 then raise exception 'fixture rollback failed'; end if;
end $$;
