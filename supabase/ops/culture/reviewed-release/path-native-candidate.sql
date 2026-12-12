-- Review candidate only: do not run in production. Generate a versioned CLI migration after CI.
CREATE OR REPLACE FUNCTION facodi.get_cultural_path_review_v1(p_path uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE
 SET search_path TO ''
AS $function$
declare actor uuid:=auth.uid(); result jsonb;
begin
 if actor is null or not coalesce(facodi.is_facodi_editor(),false)
    or coalesce(auth.jwt()->>'is_anonymous','false')='true' then
   raise exception using errcode='42501',message='culture_editor_required';
 end if;
 select jsonb_build_object(
   'id',p.id,'slug',p.slug,'title',p.title,'description',p.description,
   'objectives',p.objectives,'design',p.metadata->'facodi_learning_design',
   'updated_at',p.updated_at,'status',p.status,'published',p.published,
   'eligible',coalesce(p.status='draft' and not p.published and p.created_by is distinct from actor
     and p.metadata#>>'{culture_path,version}'='1'
     and p.metadata->>'playlist_type'='facodi_owned_editorial_sequence'
     and nullif(p.metadata->>'canonical_playlist_slug','') is null
     and m.n between 1 and 200 and m.n=m.distinct_relations and m.n=m.distinct_positions
     and m.first_position=1 and m.last_position=m.n and m.all_ready and m.all_pending,false),
   'members',coalesce(m.members,'[]'::jsonb))
 into result
 from facodi.learning_objects p
 cross join lateral (
   select count(*) n,count(distinct rr.id) distinct_relations,count(distinct rr.position) distinct_positions,
    min(rr.position) first_position,max(rr.position) last_position,
    bool_and(rr.ready) all_ready,bool_and(rr.pending) all_pending,
    jsonb_agg(jsonb_build_object(
      'relation_id',rr.id,'position',rr.position,'relation_updated_at',rr.relation_updated_at,
      'review_status',rr.review_status,'activity',rr.activity,
      'video_id',rr.video_id,'title',rr.title,'source_url',rr.source_url,
      'object_updated_at',rr.object_updated_at,'canonical_id',rr.canonical_id,
      'canonical_updated_at',rr.canonical_updated_at,'ready',rr.ready
    ) order by rr.position,rr.id,rr.canonical_id) members
   from (
     select rel.id,rel.position,rel.updated_at relation_updated_at,
       rel.metadata->>'review_status' review_status,
       coalesce(rel.metadata->>'editorial_activity',rel.metadata->>'proposed_editorial_activity') activity,
       child.id video_id,child.title,child.source_url,child.updated_at object_updated_at,
       y.id canonical_id,y.updated_at canonical_updated_at,
       coalesce(child.object_type='video' and child.published and child.status='active'
         and child.source_type in ('tube','youtube') and child.metadata#>>'{culture,batch}'='culture-pilot-v1'
         and child.metadata->>'culture_release_contract' in ('reviewed_video_v1','owner_authorized_reference_v1')
         and child.metadata->>'publication_scope'='original_youtube_reference'
         and child.source_id ~ '^[A-Za-z0-9_-]{11}$'
         and child.source_url='https://www.youtube.com/watch?v='||child.source_id
         and y.status='published' and y.youtube_video_id=child.source_id and y.canonical_url=child.source_url
         and (select count(*) from facodi.youtube_videos yy where yy.learning_object_id=child.id)=1
         and (select count(*) from facodi.external_sources s where s.learning_object_id=child.id
             and s.metadata->>'culture_batch'='culture-pilot-v1')=1
         and exists(select 1 from facodi.external_sources s where s.learning_object_id=child.id
             and s.metadata->>'culture_batch'='culture-pilot-v1'
             and ((child.source_type='tube' and s.metadata->>'origin'='tube-o2')
               or (child.source_type='youtube' and s.metadata->>'origin'='public_web_editorial_curation'))
             and (case when child.metadata->>'culture_release_contract'='owner_authorized_reference_v1' then s.metadata->'culture_owner_authorization_v1' else s.metadata->'culture_release_receipt_v1' end)->>'decision'='publish_original_reference'
             and (case when child.metadata->>'culture_release_contract'='owner_authorized_reference_v1' then s.metadata->'culture_owner_authorization_v1' else s.metadata->'culture_release_receipt_v1' end)->>'object_id'=child.id::text
             and (case when child.metadata->>'culture_release_contract'='owner_authorized_reference_v1' then s.metadata->'culture_owner_authorization_v1' else s.metadata->'culture_release_receipt_v1' end)->>'video_id'=y.id::text
             and (case when child.metadata->>'culture_release_contract'='owner_authorized_reference_v1' then s.metadata->'culture_owner_authorization_v1' else s.metadata->'culture_release_receipt_v1' end)->>'youtube_id'=child.source_id
             and nullif((case when child.metadata->>'culture_release_contract'='owner_authorized_reference_v1' then s.metadata->'culture_owner_authorization_v1' else s.metadata->'culture_release_receipt_v1' end)->>'id','') is not null
             and not s.metadata?'culture_withdrawal_receipt_v1'),false) ready,
       coalesce(rel.created_by is distinct from actor
         and rel.created_by_mechanism='culture_editorial_draft_intake'
         and rel.metadata->>'batch'='culture-paths-pilot-v1'
         and rel.metadata->>'review_status'='pending'
         and rel.metadata->>'review_scope'='proposed_pending_editorial_review'
         and nullif(btrim(rel.metadata->>'proposed_editorial_activity'),'') is not null,false) pending
     from facodi.learning_object_relations rel
     join facodi.learning_objects child on child.id=rel.child_object_id
     left join facodi.youtube_videos y on y.learning_object_id=child.id
     where rel.parent_object_id=p.id and rel.relation_type='contains'
   ) rr
 ) m
 where p.id=p_path and p.object_type='playlist' and p.slug like 'cultura-percurso-%'
   and p.metadata->>'batch'='culture-paths-pilot-v1';
 if result is null then raise exception using errcode='PT409',message='culture_path_conflict'; end if;
 return result;
end $function$;
