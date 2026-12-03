-- Read-only hosted compatibility preflight. Never impersonate a human reviewer.
begin read only;
select t.relname, t.relrowsecurity,
 has_table_privilege('authenticated',t.oid,'SELECT') as editor_can_select,
 has_table_privilege('authenticated',t.oid,'UPDATE') as editor_can_update
from pg_class t join pg_namespace n on n.oid=t.relnamespace
where n.nspname='facodi' and t.relname in ('learning_objects','youtube_videos','external_sources')
order by t.relname;
select table_name,column_name,data_type,is_nullable
from information_schema.columns where table_schema='facodi' and (
 (table_name='learning_objects' and column_name in ('id','created_by','object_type','source_type','source_id','source_url','status','published','metadata','updated_at'))
 or (table_name='youtube_videos' and column_name in ('id','learning_object_id','youtube_video_id','canonical_url','channel_title','status','metadata','updated_at'))
 or (table_name='external_sources' and column_name in ('id','learning_object_id','metadata','updated_at')))
order by table_name,column_name;
select pg_get_functiondef('facodi.is_facodi_editor()'::regprocedure) as editor_predicate;
select tablename,policyname,roles,cmd,qual,with_check from pg_policies
where schemaname='facodi' and tablename in ('learning_objects','youtube_videos','external_sources')
order by tablename,policyname;
select count(*) as pilot_count,
 count(*) filter(where o.status='draft' and not o.published and y.status='pending') as consistent_drafts,
 count(*) filter(where o.created_by is null) as no_creator_id,
 count(*) filter(where s.metadata#>>'{rights_observation,scope}'='publisher_project_license'
  and y.metadata#>>'{source_evidence,author}'=y.channel_title
  and s.metadata#>>'{provider_observation,observed_title}'=y.metadata#>>'{source_evidence,title}') as source_evidence_candidates,
 count(*) filter(where s.metadata ? 'culture_release_receipt_v1') as editorial_receipts
from facodi.learning_objects o join facodi.youtube_videos y on y.learning_object_id=o.id and y.youtube_video_id=o.source_id
join facodi.external_sources s on s.learning_object_id=o.id and s.metadata->>'culture_batch'='culture-pilot-v1'
where o.metadata#>>'{culture,batch}'='culture-pilot-v1';
set local role anon;
select current_user as role,
 (select count(*) from facodi.learning_objects where metadata#>>'{culture,batch}'='culture-pilot-v1' and not published) as visible_drafts,
 (select count(*) from facodi.youtube_videos where metadata->>'culture_batch'='culture-pilot-v1' and status='pending') as visible_pending_videos,
 (select count(*) from facodi.external_sources where metadata->>'culture_batch'='culture-pilot-v1') as visible_private_sources;
rollback;
