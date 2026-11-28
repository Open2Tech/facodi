create or replace function facodi.kf_release_reviewed_curricular_reuse_v1(p_job uuid,p_note text,p_dry_run boolean default true)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare j facodi.analysis_jobs%rowtype; s jsonb; m jsonb; u facodi.curricular_units%rowtype; d facodi.curricular_units%rowtype; c facodi.courses%rowtype; dc facodi.courses%rowtype; o facodi.learning_objects%rowtype; donor facodi.learning_object_relations%rowtype; existing facodi.learning_object_relations%rowtype; rid uuid; n integer; note text:=btrim(coalesce(p_note,'')); digest text;
begin
 if length(note) not between 80 and 2000 or p_dry_run is null then return jsonb_build_object('reason','invalid_review');end if;
 select * into j from facodi.analysis_jobs where id=p_job and request_source='kf_curricular_reuse_ai_v1' and job_type='match_video_to_curriculum' for update;
 if not found then return jsonb_build_object('reason','job_not_found');end if;
 if j.result_payload->'supplementary_release'->>'relation_id' is not null then
   select * into existing from facodi.learning_object_relations where id=(j.result_payload->'supplementary_release'->>'relation_id')::uuid and child_object_id=j.learning_object_id and metadata->>'review_job_id'=p_job::text;
   return jsonb_build_object('reason',case when found then 'already_applied' else 'released_relation_missing' end,'relation_id',existing.id);
 end if;
 s:=j.input_payload->'snapshot'; m:=j.result_payload->'assessment'->'matches'->0;
 if j.status<>'needs_review' or j.input_payload->>'contract' is distinct from 'curricular_reuse_ai.v1' or j.result_payload->>'scope' is distinct from 'catalog_metadata_advisory_only' or j.result_payload->>'outcome' is distinct from 'assessed' or j.result_payload->'publication_authorized' is distinct from 'false'::jsonb or j.result_payload->'full_content_reviewed' is distinct from 'false'::jsonb or j.result_payload->'assessment'->>'provider' not in ('gemini','openai') or jsonb_array_length(j.result_payload->'assessment'->'matches') is distinct from 1 or m->>'fit' is distinct from 'strong' or m->'grounded' is distinct from 'true'::jsonb or m->>'unit_id' is distinct from j.input_payload->>'unit_id' or s->>'unit_id' is distinct from m->>'unit_id' or s->>'resource_id' is distinct from j.learning_object_id::text or s->>'decision' is distinct from 'topic_review' or s->'modality_specific' is distinct from 'false'::jsonb or s->'both_summaries_detailed' is distinct from 'true'::jsonb then return jsonb_build_object('reason','assessment_not_eligible');end if;
 digest:=encode(sha256(convert_to((s-'existing_materials'-'evidence_digest'-'unit_rank')::text,'UTF8')),'hex');
 if digest is distinct from j.input_payload->>'evidence_digest' or digest is distinct from s->>'evidence_digest' then return jsonb_build_object('reason','evidence_digest_mismatch');end if;
 select * into u from facodi.curricular_units where id=(s->>'unit_id')::uuid for update;
 select * into d from facodi.curricular_units where id=(s->>'donor_unit_id')::uuid;
 select * into c from facodi.courses where id=u.course_id;
 select * into dc from facodi.courses where id=d.course_id;
 select * into o from facodi.learning_objects where id=j.learning_object_id;
 select * into donor from facodi.learning_object_relations where parent_object_id=d.learning_object_id and child_object_id=o.id and relation_type='contains';
 if not coalesce(u.id<>d.id and u.published and d.published and c.published and dc.published and o.published and u.status='active' and d.status='active' and c.status='active' and dc.status='active' and o.status='active' and c.institution=dc.institution and nullif(btrim(c.institution),'') is not null and lower(btrim(u.title))=lower(btrim(d.title)) and u.title=s->>'unit_title' and u.code=s->>'unit_code' and d.code=s->>'donor_code' and c.slug=s->>'course_slug' and dc.slug=s->>'donor_course' and left(u.summary,1600)=s->>'target_summary' and left(d.summary,1600)=s->>'donor_summary' and o.title=s->>'resource_title' and left(o.description,1000)=s->>'resource_description' and o.object_type=s->>'object_type' and o.source_url is not distinct from s->>'resource_url' and donor.metadata->>'review_status'='approved' and donor.metadata->>'review_scope' in ('title_and_channel_only','uc_programme_topic_match','external_landing_page','facodi_original_or_structured_curriculum') and nullif(o.metadata->>'canonical_playlist_slug','') is null,false) then return jsonb_build_object('reason','scope_changed');end if;
 if (select count(*) from facodi.learning_objects where id in (u.learning_object_id,d.learning_object_id) and published and status='active')<>2 then return jsonb_build_object('reason','parent_unavailable');end if;
 if o.object_type<>'playlist' or o.metadata->>'playlist_type' is distinct from 'facodi_owned_editorial_sequence' then return jsonb_build_object('reason','scope_not_supported');end if;
 select count(*) into n from facodi.learning_object_relations r where r.parent_object_id=o.id and r.relation_type='contains';
 if n=0 or exists(select 1 from facodi.learning_object_relations r left join facodi.learning_objects ch on ch.id=r.child_object_id where r.parent_object_id=o.id and r.relation_type='contains' and not coalesce(ch.published and ch.status='active' and ch.object_type='video' and ch.source_url~'^https://www[.]youtube[.]com/watch[?]v=[A-Za-z0-9_-]{11}$',false)) then return jsonb_build_object('reason','members_not_eligible');end if;
 if exists(select 1 from facodi.learning_object_relations r where r.parent_object_id=u.learning_object_id and r.child_object_id=o.id and r.relation_type='contains') then return jsonb_build_object('reason','already_linked');end if;
 if p_dry_run then return jsonb_build_object('reason','eligible','members',n,'unit_id',u.id,'resource_id',o.id);end if;
 insert into facodi.learning_object_relations(parent_object_id,child_object_id,relation_type,position,created_by_mechanism,metadata)
 values(u.learning_object_id,o.id,'contains',coalesce((select max(r.position) from facodi.learning_object_relations r where r.parent_object_id=u.learning_object_id and r.relation_type='contains'),0)+1,'curricular_content_reuse_v1',
 jsonb_build_object('basis','reviewed_shared_curricular_topics','batch','kf_reviewed_reuse_v1','donor_course',dc.slug,'donor_object_id',d.learning_object_id,'donor_unit_code',d.code,'target_unit_code',u.code,'reuse_scope','supplementary_catalog_topic_match','reuse_note',note,'review_job_id',j.id,'evidence_digest',digest,'full_playback_reviewed',false,'official_uc_material',false))
 on conflict(parent_object_id,child_object_id,relation_type) do nothing returning id into rid;
 if rid is null then return jsonb_build_object('reason','already_linked');end if;
 update facodi.analysis_jobs set result_payload=result_payload||jsonb_build_object('supplementary_release',jsonb_build_object('relation_id',rid,'scope','supplementary_catalog_topic_match','decision_source','delegated_catalog_review','note',note,'released_at',now(),'full_content_reviewed',false)) where id=j.id;
 return jsonb_build_object('reason','applied','relation_id',rid,'members',n,'unit_id',u.id,'resource_id',o.id);
end $$;
revoke all on function facodi.kf_release_reviewed_curricular_reuse_v1(uuid,text,boolean) from public,anon,authenticated,service_role;
grant execute on function facodi.kf_release_reviewed_curricular_reuse_v1(uuid,text,boolean) to postgres;
