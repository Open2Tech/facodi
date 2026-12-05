-- Disposable fixture only. No hosted edits or fabricated production approvals.
begin;
grant insert,delete on facodi.learning_objects,facodi.youtube_videos,facodi.external_sources to authenticated;
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"20000000-0000-4000-8000-000000000002","app_metadata":{"role":"editor"}}',true);
do $$
declare
 stmt text;
 obj uuid:='10000000-0000-4000-8000-000000000001';
 review jsonb:='{"identity_confirmed":true,"publisher_rights_confirmed":true,"audience_checked":true,"framing_checked":true,"original_source_access_checked":true,"independent_review_attested":true}';
 ot timestamptz; vt timestamptz; st timestamptz; receipt uuid;
begin
 foreach stmt in array array[
  'update facodi.learning_objects set published=true,status=''active''',
  'update facodi.learning_objects set metadata=metadata-''culture''',
  'update facodi.learning_objects set created_by=null',
  'update facodi.learning_objects set source_id=''DIFFERENT01''',
  'update facodi.learning_objects set metadata=metadata||''{"culture_release_contract":"reviewed_video_v1"}''::jsonb',
  'delete from facodi.learning_objects',
  'update facodi.youtube_videos set status=''published''',
  'update facodi.youtube_videos set status=''processed''',
  'delete from facodi.youtube_videos',
  'update facodi.external_sources set metadata=metadata||''{"culture_release_receipt_v1":{"id":"fabricated"}}''::jsonb',
  'delete from facodi.external_sources'
 ] loop
  begin
   execute stmt;
   raise exception 'guard accepted: %',stmt;
  exception when insufficient_privilege then
   if sqlerrm<>'culture_direct_write_forbidden' then raise; end if;
  end;
 end loop;
 -- Genuine draft enrichment stays available and changes the review snapshot.
 update facodi.learning_objects set metadata=metadata||'{"editorial_note":"Synthetic draft note"}'::jsonb where id=obj;
 select updated_at into strict ot from facodi.learning_objects where id=obj;
 select updated_at into strict vt from facodi.youtube_videos where learning_object_id=obj;
 select updated_at into strict st from facodi.external_sources where learning_object_id=obj;
 receipt:=facodi.release_reviewed_cultural_video_v1(obj,ot,vt,st,review,'Synthetic independent reviewer in disposable fixture.');
 if receipt is null then raise exception 'reviewed release failed'; end if;
 foreach stmt in array array[
   'update facodi.learning_objects set published=false,status=''draft''',
   'update facodi.learning_objects set metadata=metadata||''{"editorial_note":"unreviewed"}''::jsonb',
   'update facodi.youtube_videos set status=''archived''',
   'update facodi.external_sources set metadata=metadata-''culture_release_receipt_v1'''
 ] loop
  begin
   execute stmt;
   raise exception 'post-release guard accepted: %',stmt;
  exception when insufficient_privilege then
   if sqlerrm<>'culture_direct_write_forbidden' then raise; end if;
  end;
 end loop;
 select updated_at into strict ot from facodi.learning_objects where id=obj;
 select updated_at into strict vt from facodi.youtube_videos where learning_object_id=obj;
 select updated_at into strict st from facodi.external_sources where learning_object_id=obj;
 receipt:=facodi.withdraw_reviewed_cultural_video_v1(obj,ot,vt,st,'Synthetic reviewed withdrawal in disposable fixture.',true);
 if receipt is null or not exists(select 1 from facodi.learning_objects where id=obj and not published and status='archived') then
  raise exception 'reviewed withdrawal failed';
 end if;
end $$;
rollback;
