-- Synthetic data only. Run after proposal on disposable PostgreSQL.
-- Separate transactions for chronological reviews; no production identity or writes.
begin;
do $$ begin
 if has_function_privilege('anon','facodi.list_editor_school_review_targets_v1(uuid)','EXECUTE')
 or has_function_privilege('anon','facodi.list_editor_school_review_queue_v1(uuid)','EXECUTE')
 or has_function_privilege('anon','facodi.record_editor_school_review_v1(uuid,text,text,text,text)','EXECUTE')
 or has_table_privilege('anon','facodi.course_editorial_review_decisions','SELECT')
 or has_table_privilege('authenticated','facodi.course_editorial_review_decisions','UPDATE')
 or has_table_privilege('authenticated','facodi.course_editorial_review_decisions','DELETE') then
 raise exception 'Unexpected privileges'; end if;
end $$;
set local role anon;
do $$ begin
 if exists(select 1 from facodi.learning_objects where slug='school-pt-module') then raise exception 'Anonymous draft visible'; end if;
 begin
  perform facodi.list_editor_school_review_queue_v1(md5('school-pt')::uuid);
  raise exception 'Anonymous RPC succeeded';
 exception when insufficient_privilege then null;
 end;
end $$;
reset role;
set local role authenticated;
select set_config('request.jwt.claims',jsonb_build_object('sub',md5('reader-a')::uuid,'role','authenticated','user_metadata',jsonb_build_object('role','editor'))::text,true);
do $$ begin
 if exists(select 1 from facodi.list_editor_school_review_queue_v1(md5('school-pt')::uuid)) then raise exception 'Ordinary reader sees review queue'; end if;
 begin
  perform facodi.record_editor_school_review_v1(md5('school-pt')::uuid,'school-pt-module','fake','editorial_verified','Synthetic test note');
  raise exception 'Reader write succeeded';
 exception when insufficient_privilege then null;
 end;
end $$;
select set_config('request.jwt.claims',jsonb_build_object('sub',md5('editor-a')::uuid,'role','authenticated','is_anonymous',true,'app_metadata',jsonb_build_object('role','editor'))::text,true);
do $$ begin
 if exists(select 1 from facodi.list_editor_school_review_queue_v1(md5('school-pt')::uuid)) then raise exception 'Anonymous-auth queue visible'; end if;
 begin
  perform facodi.record_editor_school_review_v1(md5('school-pt')::uuid,'school-pt-module','fake','editorial_verified','Synthetic test note');
  raise exception 'Anonymous-auth write succeeded';
 exception when insufficient_privilege then null;
 end;
end $$;
select set_config('request.jwt.claims',jsonb_build_object('sub',md5('editor-a')::uuid,'role','authenticated','app_metadata',jsonb_build_object('role','editor'))::text,true);
do $test$
declare target record; rid uuid;
begin
 if (select count(*) from facodi.list_editor_school_review_queue_v1(md5('school-pt')::uuid))<>1
 or (select count(*) from facodi.list_editor_school_review_queue_v1(md5('school-br')::uuid))<>1
 or exists(select 1 from facodi.list_editor_school_review_queue_v1(md5('course-a')::uuid)) then raise exception 'Invalid target scope or duplicates'; end if;
 select * into strict target from facodi.list_editor_school_review_queue_v1(md5('school-pt')::uuid);
 if target.school_years<>array[10,11] or length(target.content_fingerprint)<>64 or target.latest_editorial_decision is not null then raise exception 'Invalid initial queue'; end if;
 begin
  perform facodi.record_editor_school_review_v1(md5('school-br')::uuid,target.module_slug,target.content_fingerprint,'editorial_verified','Synthetic test note');
  raise exception 'Wrong course write succeeded';
 exception when invalid_parameter_value then null;
 end;
 begin
  perform facodi.record_editor_school_review_v1(target.course_id,target.module_slug,'stale','editorial_verified','Synthetic test note');
  raise exception 'Stale hash accepted';
 exception when invalid_parameter_value then null;
 end;
 begin
  perform facodi.record_editor_school_review_v1(target.course_id,target.module_slug,target.content_fingerprint,'editorial_verified','short');
  raise exception 'Malformed note accepted';
 exception when invalid_parameter_value then null;
 end;
 begin
  perform facodi.record_editor_school_review_v1(target.course_id,target.module_slug,target.content_fingerprint,'published','Synthetic test note');
  raise exception 'Invalid decision accepted';
 exception when invalid_parameter_value then null;
 end;
 -- Direct table access cannot use wrong identity, scope, timestamp or metadata.
 begin
  insert into facodi.course_editorial_review_decisions(course_id,target_object_id,issue_key,issue_kind,decision,review_note,reviewed_by,metadata)
   values(target.course_id,target.module_id,'escola-v1:module:'||target.module_slug,'study_module','editorial_verified','Synthetic test note',md5('editor-b')::uuid,jsonb_build_object('recorded_via','record_editor_school_review_v1','scope','school_original_module_content_v1','content_fingerprint',target.content_fingerprint,'does_not_automatically_change_publication',true));
  raise exception 'Forged reviewer accepted';
 exception when insufficient_privilege then null;
 end;
 begin
  insert into facodi.course_editorial_review_decisions(course_id,target_object_id,issue_key,issue_kind,decision,review_note,reviewed_by,metadata)
   values(md5('school-br')::uuid,target.module_id,'escola-v1:module:'||target.module_slug,'study_module','editorial_verified','Synthetic test note',auth.uid(),jsonb_build_object('recorded_via','record_editor_school_review_v1','scope','school_original_module_content_v1','content_fingerprint',target.content_fingerprint,'does_not_automatically_change_publication',true));
  raise exception 'Cross-course direct insert accepted';
 exception when insufficient_privilege then null;
 end;
 begin
  insert into facodi.course_editorial_review_decisions(course_id,target_object_id,issue_key,issue_kind,decision,review_note,reviewed_by,metadata,reviewed_at)
   values(target.course_id,target.module_id,'escola-v1:module:'||target.module_slug,'study_module','editorial_verified','Synthetic test note',auth.uid(),jsonb_build_object('recorded_via','record_editor_school_review_v1','scope','school_original_module_content_v1','content_fingerprint',target.content_fingerprint,'does_not_automatically_change_publication',true),transaction_timestamp()-interval '1 day');
  raise exception 'Forged timestamp accepted';
 exception when insufficient_privilege then null;
 end;
 begin
  insert into facodi.course_editorial_review_decisions(course_id,target_object_id,issue_key,issue_kind,decision,review_note,reviewed_by,metadata)
   values(target.course_id,target.module_id,'escola-v1:module:'||target.module_slug,'study_module','editorial_verified','Synthetic test note',auth.uid(),'{"publish":true}');
  raise exception 'Arbitrary metadata accepted';
 exception when insufficient_privilege then null;
 end;
 rid:=facodi.record_editor_school_review_v1(target.course_id,target.module_slug,target.content_fingerprint,'editorial_verified','Synthetic valid review');
 if not exists(select 1 from facodi.course_editorial_review_decisions where id=rid and reviewed_by=auth.uid())
 or not exists(select 1 from facodi.list_editor_school_review_queue_v1(target.course_id) where latest_editorial_decision='editorial_verified') then raise exception 'Valid review missing'; end if;
 -- Preserve the existing Ifes module branch.
 insert into facodi.course_editorial_review_decisions(course_id,target_object_id,issue_key,issue_kind,decision,review_note,reviewed_by)
 values(md5('facodi:ifes:cariacica:administracao:2026:course:record')::uuid,md5('legacy')::uuid,'ifes-admin26:module:legacy','study_module','revision_required','Synthetic legacy note',auth.uid());
end $test$;
reset role;
commit;

begin;
set local role authenticated;
select set_config('request.jwt.claims',jsonb_build_object('sub',md5('editor-b')::uuid,'role','authenticated','app_metadata',jsonb_build_object('role','editor'))::text,true);
do $$ declare target record; previous_hash text; begin
 select content_fingerprint into strict previous_hash from facodi.list_editor_school_review_queue_v1(md5('school-pt')::uuid);
 update facodi.learning_objects set metadata=metadata||jsonb_build_object('concept_note','Changed fixture theory') where id=md5('school-pt-module')::uuid;
 select * into strict target from facodi.list_editor_school_review_queue_v1(md5('school-pt')::uuid);
 if target.content_fingerprint=previous_hash or target.latest_editorial_decision is not null then raise exception 'Stale review not invalidated'; end if;
 begin
  perform facodi.record_editor_school_review_v1(target.course_id,target.module_slug,previous_hash,'editorial_verified','Synthetic old content');
  raise exception 'Old content accepted';
 exception when invalid_parameter_value then null;
 end;
 perform facodi.record_editor_school_review_v1(target.course_id,target.module_slug,target.content_fingerprint,'revision_required','Synthetic second review');
 if not exists(select 1 from facodi.list_editor_school_review_queue_v1(target.course_id) where latest_editorial_decision='revision_required') then raise exception 'New review not current'; end if;
end $$;
reset role;
commit;

begin;
set local role authenticated;
select set_config('request.jwt.claims',jsonb_build_object('sub',md5('editor-b')::uuid,'role','authenticated','app_metadata',jsonb_build_object('role','editor'))::text,true);
do $$ declare target record; begin
 select * into strict target from facodi.list_editor_school_review_queue_v1(md5('school-pt')::uuid);
 perform facodi.record_editor_school_review_v1(target.course_id,target.module_slug,target.content_fingerprint,'not_suitable','Synthetic third review');
 if not exists(select 1 from facodi.list_editor_school_review_queue_v1(target.course_id) where latest_editorial_decision='not_suitable') then raise exception 'Latest negative review not respected'; end if;
end $$;
reset role;
do $$ begin
 if (select count(*) from facodi.course_editorial_review_decisions where issue_key like 'escola-v1:module:%')<>3
 or (select count(*) from facodi.course_editorial_review_decisions where issue_key like 'ifes-admin26:%')<>1 then raise exception 'Append-only history mismatch'; end if;
 if exists(select 1 from facodi.courses where id in (md5('school-pt')::uuid,md5('school-br')::uuid) and published)
 or exists(select 1 from facodi.learning_objects where slug in ('school-pt-module','school-br-module') and published)
 or exists(select 1 from facodi.learning_object_relations where metadata->>'review_status'='approved') then raise exception 'Review changed publication'; end if;
end $$;
set local role authenticated;
select set_config('request.jwt.claims',jsonb_build_object('sub',md5('reader-a')::uuid,'role','authenticated')::text,true);
do $$ begin
 if exists(select 1 from facodi.course_editorial_review_decisions) then raise exception 'Reader can see review ledger'; end if;
end $$;
reset role;
rollback;
select 'school_editorial_contract_passed' as result;
