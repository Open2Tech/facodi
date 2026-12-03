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
-- Verify cardinality of the exact locked rows, not just joined counts.
with pilot as (
 select o.id, o.source_id, o.source_url from facodi.learning_objects o
 where o.metadata#>>'{culture,batch}'='culture-pilot-v1'
)
select count(*) as pilot_objects,
 count(*) filter(where (select count(*) from facodi.youtube_videos y where y.learning_object_id=p.id)=1) as unique_video_rows,
 count(*) filter(where (select count(*) from facodi.external_sources s where s.learning_object_id=p.id and s.metadata->>'culture_batch'='culture-pilot-v1' and s.metadata->>'origin'='tube-o2')=1) as unique_provenance_rows,
 count(*) filter(where exists(select 1 from facodi.learning_objects other where other.id<>p.id and other.object_type='video' and other.published and (other.source_id=p.source_id or other.source_url=p.source_url))) as duplicate_public_references
from pilot p;
-- Check actual state constraints and timestamp-maintenance triggers before installation.
select conrelid::regclass::text as table_name, conname, pg_get_constraintdef(oid) as definition
from pg_constraint where conrelid in ('facodi.learning_objects'::regclass,'facodi.youtube_videos'::regclass,'facodi.external_sources'::regclass)
and contype in ('c','u') order by 1,2;
select event_object_table,trigger_name,action_statement from information_schema.triggers
where event_object_schema='facodi' and event_object_table in ('learning_objects','youtube_videos','external_sources')
and event_manipulation='UPDATE' order by 1,2;
select to_regprocedure('facodi.release_reviewed_cultural_video_v1(uuid,timestamptz,timestamptz,timestamptz,jsonb,text)') is not null as rpc_installed;
set local role anon;
select current_user as role,
 (select count(*) from facodi.learning_objects where metadata#>>'{culture,batch}'='culture-pilot-v1' and not published) as visible_drafts,
 (select count(*) from facodi.youtube_videos where metadata->>'culture_batch'='culture-pilot-v1' and status='pending') as visible_pending_videos,
 (select count(*) from facodi.external_sources where metadata->>'culture_batch'='culture-pilot-v1') as visible_private_sources;
rollback;
