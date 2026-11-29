create or replace function facodi.kf_reference_intake_candidates_v1(p_since timestamptz default '2026-11-29 00:50:00+00') returns jsonb
language sql stable security invoker set search_path='' as $$
select coalesce(jsonb_agg(x.item order by x.created_at,x.id),'[]'::jsonb) from (
 select r.id,r.created_at,jsonb_build_object('contract','reference_intake.v1','relation_id',r.id,'source_id',o.source_id,'unit_code',u.code,'course_slug',c.slug,'context',btrim(r.metadata->>'match_rationale')) item
 from facodi.learning_object_relations r join facodi.learning_objects o on o.id=r.child_object_id
 join facodi.curricular_units u on u.learning_object_id=r.parent_object_id join facodi.courses c on c.id=u.course_id join facodi.learning_objects parent on parent.id=u.learning_object_id
 where r.created_at>=p_since and r.relation_type='contains' and r.created_by_mechanism='metadata_based_educational_curation'
 and r.metadata->>'review_status'='approved' and r.metadata->>'review_scope'='title_and_channel_only' and r.metadata->>'source_metadata_verified'='youtube_oembed'
 and length(btrim(coalesce(r.metadata->>'match_rationale',''))) between 40 and 1000
 and o.object_type='video' and o.published and o.status='active' and o.source_id~'^[A-Za-z0-9_-]{11}$' and o.source_url='https://www.youtube.com/watch?v='||o.source_id
 and u.published and u.status='active' and u.code~'^[A-Za-z0-9_.-]{1,40}$' and c.slug~'^[A-Za-z0-9_-]{1,120}$' and length(btrim(coalesce(u.summary,'')))>30 and c.published and c.status='active' and parent.published and parent.status='active'
 and (select count(*) from facodi.learning_objects z where z.source_id=o.source_id or z.source_url=o.source_url)=1
 and not exists(select 1 from facodi.kf_bridge_receipts b where b.event_key in ('kf:reference-delivery:v1:'||r.id::text,'kf:reference-intake-failed:v1:'||r.id::text) or (b.payload->>'contract'='resource_source_evidence.v1' and jsonb_typeof(b.payload->'items')='array' and b.payload->'items' @> jsonb_build_array(jsonb_build_object('video_id',o.source_id))))
 order by r.created_at,r.id limit 20
) x;
$$;
revoke all on function facodi.kf_reference_intake_candidates_v1(timestamptz) from public,anon,authenticated,service_role;
grant execute on function facodi.kf_reference_intake_candidates_v1(timestamptz) to postgres;

