-- Disposable only: run after concurrency-test.py has committed the synthetic release.
begin;
do $$ begin
 if has_function_privilege('anon','facodi.withdraw_reviewed_cultural_video_v1(uuid,timestamptz,timestamptz,timestamptz,text,boolean)','EXECUTE')
 or has_function_privilege('service_role','facodi.withdraw_reviewed_cultural_video_v1(uuid,timestamptz,timestamptz,timestamptz,text,boolean)','EXECUTE')
 or not has_function_privilege('authenticated','facodi.withdraw_reviewed_cultural_video_v1(uuid,timestamptz,timestamptz,timestamptz,text,boolean)','EXECUTE')
 then raise exception 'withdrawal grants incorrect'; end if;
end $$;
create function facodi.fixture_fail_withdrawal() returns trigger language plpgsql as $$
begin
 if new.status='archived' and current_setting('fixture.fail_withdrawal',true)='yes' then
  raise exception 'fixture_forced_withdrawal_failure';
 end if;
 return new;
end $$;
create trigger fail_withdrawal before update on facodi.learning_objects for each row execute function facodi.fixture_fail_withdrawal();
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"20000000-0000-4000-8000-000000000003","app_metadata":{"role":"editor"}}',true);
do $$
declare
 obj uuid:='10000000-0000-4000-8000-000000000001';
 ot timestamptz; vt timestamptz; st timestamptz;
 original jsonb; receipt uuid;
 reason text:='Synthetic test-only withdrawal reason.';
begin
 select updated_at into strict ot from facodi.learning_objects where id=obj and published;
 select updated_at into strict vt from facodi.youtube_videos where learning_object_id=obj and status='published';
 select updated_at,metadata->'culture_release_receipt_v1' into strict st,original from facodi.external_sources where learning_object_id=obj;
 perform set_config('request.jwt.claims','{"sub":"20000000-0000-4000-8000-000000000003","user_metadata":{"role":"editor"}}',true);
 begin
  perform facodi.withdraw_reviewed_cultural_video_v1(obj,ot,vt,st,reason,true);
  raise exception 'ordinary user accepted';
 exception when insufficient_privilege then
  if sqlerrm<>'culture_editor_required' then raise; end if;
 end;
 perform set_config('request.jwt.claims','{"sub":"20000000-0000-4000-8000-000000000003","app_metadata":{"role":"editor"}}',true);
 begin
  perform facodi.withdraw_reviewed_cultural_video_v1(obj,ot,vt,st,reason,false);
  raise exception 'unconfirmed withdrawal accepted';
 exception when invalid_parameter_value then null;
 end;
 begin
  perform facodi.withdraw_reviewed_cultural_video_v1(obj,ot,vt,st-interval '1 second',reason,true);
  raise exception 'stale source accepted';
 exception when sqlstate 'PT409' then
  if sqlerrm<>'culture_source_conflict' then raise; end if;
 end;
 perform set_config('fixture.fail_withdrawal','yes',true);
 begin
  perform facodi.withdraw_reviewed_cultural_video_v1(obj,ot,vt,st,reason,true);
  raise exception 'failure did not propagate';
 exception when raise_exception then
  if sqlerrm<>'fixture_forced_withdrawal_failure' then raise; end if;
 end;
 if not exists(select 1 from facodi.learning_objects where id=obj and published and updated_at=ot)
 or not exists(select 1 from facodi.youtube_videos where learning_object_id=obj and status='published' and updated_at=vt)
 or not exists(select 1 from facodi.external_sources where learning_object_id=obj and updated_at=st and not(metadata?'culture_withdrawal_receipt_v1'))
 then raise exception 'partial withdrawal survived rollback'; end if;
 perform set_config('fixture.fail_withdrawal','no',true);
 receipt:=facodi.withdraw_reviewed_cultural_video_v1(obj,ot,vt,st,reason,true);
 if receipt is null
 or not exists(select 1 from facodi.learning_objects where id=obj and not published and status='archived' and not(metadata?'culture_withdrawal_receipt_v1'))
 or not exists(select 1 from facodi.youtube_videos where learning_object_id=obj and status='archived')
 or not exists(select 1 from facodi.external_sources where learning_object_id=obj and metadata->'culture_release_receipt_v1'=original and metadata#>>'{culture_withdrawal_receipt_v1,id}'=receipt::text and metadata#>>'{culture_withdrawal_receipt_v1,actor_id}'='20000000-0000-4000-8000-000000000003')
 then raise exception 'withdrawal audit contract failed'; end if;
 begin
  perform facodi.withdraw_reviewed_cultural_video_v1(obj,ot,vt,st,reason,true);
  raise exception 'replay accepted';
 exception when sqlstate 'PT409' then null;
 end;
end $$;
reset role;
set local role anon;
do $$ begin
 if exists(select 1 from facodi.learning_objects) or exists(select 1 from facodi.youtube_videos) then
  raise exception 'withdrawn reference still visible';
 end if;
end $$;
rollback;
