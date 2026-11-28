create or replace function facodi.kf_prepare_private_av_lexical_queue_v1()
returns jsonb language plpgsql security invoker set search_path='' as $$
declare candidate record; result jsonb; prepared integer:=0; rejected integer:=0;
begin
 if not pg_try_advisory_xact_lock(391726,26) then return jsonb_build_object('ok',true,'reason','busy','prepared',0);end if;
 for candidate in
 select y.id from facodi.youtube_videos y join facodi.learning_objects o on o.id=y.learning_object_id
 join facodi.curricular_units u on u.id::text=o.metadata->'kf_curricular_candidate_v1'->>'unit_id'
 join facodi.courses c on c.id=u.course_id
 where y.status='pending' and o.status='draft' and not o.published and o.object_type='video' and u.published and c.published
 and y.youtube_video_id=o.source_id and y.canonical_url=o.source_url and o.source_url='https://www.youtube.com/watch?v='||o.source_id
 and facodi.kf_private_av_candidate_admitted_v1(o.id,o.source_id,o.metadata)
 and (select count(*) from facodi.video_classifications v where v.video_id=y.id and v.curricular_unit_id=u.id and v.status='needs_review' and v.needs_review and v.metadata->>'contract'='resource_curation_candidate.v1')=1
 and not exists(select 1 from facodi.analysis_jobs a where a.video_id=y.id and a.request_source='kf_private_candidate_review_v1' and a.job_type='match_video_to_curriculum')
 order by o.created_at,o.id limit 5
 loop
   result:=facodi.kf_review_video_candidate_v1(candidate.id);
   if result->>'reason'='review_required' then prepared:=prepared+1;
   elsif result->>'reason' not in ('already_recorded','busy') then rejected:=rejected+1;end if;
 end loop;
 return jsonb_build_object('ok',true,'reason',case when prepared>0 then 'prepared' else 'empty' end,'prepared',prepared,'rejected',rejected);
end $$;
revoke all on function facodi.kf_prepare_private_av_lexical_queue_v1() from public,anon,authenticated,service_role;
grant execute on function facodi.kf_prepare_private_av_lexical_queue_v1() to postgres;
CREATE OR REPLACE FUNCTION facodi.kf_dispatch_private_av_v2()
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare k text; r extensions.http_response; b jsonb; intake jsonb;
begin
 if not pg_try_advisory_xact_lock(391726,7) then return jsonb_build_object('reason','busy'); end if;
 intake:=facodi.kf_prepare_private_av_lexical_queue_v1();
 select decrypted_secret into k from vault.decrypted_secrets where name='facodi_suggestion_worker_secret';
 if k is null or length(k)<32 then raise exception 'Private AV credential unavailable'; end if;
 select * into r from extensions.http(('POST','https://wvkjainfwsyiyfcmbtid.supabase.co/functions/v1/facodi-suggestion-analysis',array[extensions.http_header('x-facodi-worker-secret',k)],'application/json','{"kf_private_av":true,"dry_run":{"title":""}}')::extensions.http_request);
 if r.status not in (200,202) then raise exception 'Private AV dispatch failed HTTP %',r.status; end if;
 b:=r.content::jsonb;
 if b->>'reason' not in ('claimed','completed','busy','running','daily_limit','circuit_open','empty') or b->>'reason' is null then raise exception 'Unexpected private AV acknowledgment'; end if;
 return jsonb_build_object('reason',b->>'reason','job_id',b->'job_id','http_status',r.status,'lexical_intake',intake);
end $function$
;
create or replace function facodi.kf_run_private_av_review_v1()
returns jsonb language sql security invoker set search_path='' as $$ select facodi.kf_dispatch_private_av_v2() $$;
revoke all on function facodi.kf_run_private_av_review_v1() from public,anon,authenticated,service_role;
grant execute on function facodi.kf_run_private_av_review_v1() to postgres;
