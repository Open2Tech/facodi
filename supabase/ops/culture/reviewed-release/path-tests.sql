-- Disposable only. Existing concurrency test has published the synthetic member.
begin;
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"20000000-0000-4000-8000-000000000002","app_metadata":{"role":"editor"}}',true);
do $$
declare path uuid:='50000000-0000-4000-8000-000000000001';
 video uuid:='10000000-0000-4000-8000-000000000001';
 review jsonb:='{"order_checked":true,"activities_checked":true,"scope_checked":true,"independent_review_attested":true}';
 snap jsonb; receipt uuid; ot timestamptz; vt timestamptz; st timestamptz;
begin
 begin update facodi.learning_objects set published=true,status='active' where id=path;
   raise exception 'path bypass accepted'; exception when insufficient_privilege then
   if sqlerrm<>'culture_path_direct_write_forbidden' then raise; end if; end;
 begin update facodi.learning_object_relations set metadata=metadata||'{"review_status":"approved"}' where parent_object_id=path;
   raise exception 'relation bypass accepted'; exception when insufficient_privilege then
   if sqlerrm<>'culture_path_direct_write_forbidden' then raise; end if; end;
 snap:=facodi.get_cultural_path_review_v1(path);
 if snap->>'eligible'<>'true' then raise exception 'reviewed member not eligible'; end if;
 begin perform facodi.release_reviewed_cultural_path_v1(path,snap,'{}','Synthetic incomplete review note.');
   raise exception 'incomplete review accepted'; exception when invalid_parameter_value then null; end;
 update facodi.learning_objects set title='Synthetic amended path' where id=path;
 begin perform facodi.release_reviewed_cultural_path_v1(path,snap,review,'Synthetic independent path review.');
   raise exception 'stale snapshot accepted'; exception when sqlstate 'PT409' then null; end;
 perform set_config('request.jwt.claims','{"sub":"20000000-0000-4000-8000-000000000001","app_metadata":{"role":"editor"}}',true);
 snap:=facodi.get_cultural_path_review_v1(path);
 if snap->>'eligible'<>'false' then raise exception 'creator eligible'; end if;
 begin perform facodi.release_reviewed_cultural_path_v1(path,snap,review,'Synthetic creator review.');
   raise exception 'creator release accepted'; exception when sqlstate 'PT409' then null; end;
 perform set_config('request.jwt.claims','{"sub":"20000000-0000-4000-8000-000000000002","app_metadata":{"role":"editor"}}',true);
 snap:=facodi.get_cultural_path_review_v1(path);
 receipt:=facodi.release_reviewed_cultural_path_v1(path,snap,review,'Synthetic independent path review.');
 if receipt is null or not exists(select 1 from facodi.learning_objects where id=path and published and status='active')
   or not exists(select 1 from facodi.learning_object_relations where parent_object_id=path
     and metadata->>'review_status'='approved' and metadata->>'editorial_activity'='Synthetic proposed activity.')
 then raise exception 'path publication failed'; end if;
 begin perform facodi.release_reviewed_cultural_path_v1(path,snap,review,'Synthetic independent path review.');
   raise exception 'path replay accepted'; exception when sqlstate 'PT409' then null; end;
 -- Rehearse manual withdrawal in a savepoint, then test automatic member withdrawal.
 begin
   snap:=facodi.get_cultural_path_review_v1(path);
   receipt:=facodi.withdraw_reviewed_cultural_path_v1(path,snap,'Synthetic manual path withdrawal.',true);
   if receipt is null or not exists(select 1 from facodi.learning_objects where id=path and not published and status='archived') then
     raise exception 'manual path withdrawal failed'; end if;
   raise exception using errcode='P0002',message='rollback_manual_withdrawal_test';
 exception when no_data_found then if sqlerrm<>'rollback_manual_withdrawal_test' then raise; end if; end;
 select updated_at into strict ot from facodi.learning_objects where id=video;
 select updated_at into strict vt from facodi.youtube_videos where learning_object_id=video;
 select updated_at into strict st from facodi.external_sources where learning_object_id=video;
 perform facodi.withdraw_reviewed_cultural_video_v1(video,ot,vt,st,'Synthetic member withdrawal cascade.',true);
 if not exists(select 1 from facodi.learning_objects where id=path and not published and status='archived')
 then raise exception 'dependent path remained public'; end if;
end $$;
reset role;
do $$ begin
 if (select count(*) from facodi_culture_private.path_decisions)<>2
   or exists(select 1 from facodi.learning_objects where published)
 then raise exception 'path audit or cascade failed'; end if;
end $$;
set local role anon;
do $$ begin
 if exists(select 1 from facodi.learning_object_relations) or exists(select 1 from facodi.learning_objects)
 then raise exception 'withdrawn path still public'; end if;
 if has_function_privilege('anon','facodi.list_cultural_path_review_v1()','execute') then raise exception 'private queue exposed'; end if;
end $$;
rollback;
