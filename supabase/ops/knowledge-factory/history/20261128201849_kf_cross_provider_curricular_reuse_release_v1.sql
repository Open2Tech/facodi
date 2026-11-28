create or replace function facodi.kf_release_confirmed_curricular_reuse_v1(p_job uuid,p_dry_run boolean default true)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare j facodi.analysis_jobs%rowtype; a jsonb; b jsonb; s jsonb; m jsonb; k jsonb; result jsonb; note text; evidence text;
begin
 select * into j from facodi.analysis_jobs where id=p_job and request_source='kf_curricular_reuse_ai_v1' and job_type='match_video_to_curriculum' for update;
 if not found then return jsonb_build_object('reason','job_not_found');end if;
 a:=j.result_payload->'assessment'; b:=a->'confirmation'; s:=j.input_payload->'snapshot'; m:=a->'matches'->0; k:=b->'matches'->0;
 if not coalesce(j.status='needs_review' and a->>'provider' in ('gemini','openai') and b->>'provider' in ('gemini','openai') and a->>'provider'<>b->>'provider'
 and length(coalesce(b->>'model','')) between 1 and 150 and b->>'error' is null
 and jsonb_typeof(a->'matches')='array' and jsonb_typeof(b->'matches')='array' and jsonb_array_length(a->'matches')=1 and jsonb_array_length(b->'matches')=1
 and m->>'fit'='strong' and k->>'fit'='strong' and m->'grounded'='true'::jsonb and k->'grounded'='true'::jsonb
 and m->>'unit_id'=j.input_payload->>'unit_id' and k->>'unit_id'=m->>'unit_id'
 and s->>'object_type'='playlist' and s->>'resource_url' is null,false) then return jsonb_build_object('reason','independent_confirmation_required');end if;
 evidence:=lower(coalesce(s->>'resource_title','')||' '||coalesce(s->>'resource_description',''));
 if length(btrim(coalesce(m->>'quote',''))) not between 4 and 120 or length(btrim(coalesce(k->>'quote',''))) not between 4 and 120 or position(lower(btrim(m->>'quote')) in evidence)=0 or position(lower(btrim(k->>'quote')) in evidence)=0 then return jsonb_build_object('reason','quote_not_grounded');end if;
 if exists(select 1 from facodi.learning_object_relations r join facodi.kf_youtube_source_health h on h.learning_object_id=r.child_object_id where r.parent_object_id=j.learning_object_id and r.relation_type='contains' and h.consecutive_unavailable_days>=2) then return jsonb_build_object('reason','source_incident');end if;
 note:='Correspondência temática complementar confirmada por dois fornecedores distintos ('||(a->>'provider')||' e '||(b->>'provider')||') com citações dos metadados existentes. Não representa revisão integral, equivalência curricular ou homologação institucional.';
 result:=facodi.kf_release_reviewed_curricular_reuse_v1(p_job,note,p_dry_run);
 if not p_dry_run and result->>'reason'='applied' then
 update facodi.analysis_jobs set result_payload=jsonb_set(result_payload,'{supplementary_release,decision_source}','"cross_provider_catalog_review"'::jsonb) where id=p_job;
 update facodi.learning_object_relations set metadata=metadata||jsonb_build_object('decision_source','cross_provider_catalog_review','review_providers',jsonb_build_array(a->>'provider',b->>'provider')) where id=(result->>'relation_id')::uuid;
 end if;
 return result;
end $$;
revoke all on function facodi.kf_release_confirmed_curricular_reuse_v1(uuid,boolean) from public,anon,authenticated,service_role;
grant execute on function facodi.kf_release_confirmed_curricular_reuse_v1(uuid,boolean) to postgres;
create or replace function facodi.kf_run_confirmed_curricular_reuse_v1()
returns jsonb language plpgsql security invoker set search_path='' as $$
declare j record; result jsonb; applied integer:=0; skipped integer:=0;
begin
 if not pg_try_advisory_xact_lock(391726,31) then return jsonb_build_object('reason','busy');end if;
 for j in select id from facodi.analysis_jobs where request_source='kf_curricular_reuse_ai_v1' and status='needs_review'
 and jsonb_typeof(result_payload->'assessment'->'confirmation')='object' and result_payload->'assessment'->'confirmation'->>'error' is null
 and result_payload->'supplementary_release' is null and result_payload->'automatic_release_attempt' is null
 order by completed_at,id limit 3
 loop
 result:=facodi.kf_release_confirmed_curricular_reuse_v1(j.id,false);
 update facodi.analysis_jobs set result_payload=result_payload||jsonb_build_object('automatic_release_attempt',jsonb_build_object('reason',result->>'reason','at',now())) where id=j.id;
 if result->>'reason'='applied' then applied:=applied+1;else skipped:=skipped+1;end if;
 end loop;
 return jsonb_build_object('reason','complete','applied',applied,'skipped',skipped);
end $$;
revoke all on function facodi.kf_run_confirmed_curricular_reuse_v1() from public,anon,authenticated,service_role;
grant execute on function facodi.kf_run_confirmed_curricular_reuse_v1() to postgres;
