update facodi.external_sources s set metadata=jsonb_set(s.metadata,'{culture_owner_authorization_v1,video_id}',to_jsonb(y.id)) from facodi.youtube_videos y where y.learning_object_id=s.learning_object_id and s.metadata#>>'{culture_owner_authorization_v1,authorization_source}'='project_owner_explicit_chat_instruction_2026_12_12' and not (s.metadata->'culture_owner_authorization_v1' ? 'video_id');
CREATE OR REPLACE FUNCTION facodi_culture_private.guard_pilot_write()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare
 old_pilot boolean := false;
 new_pilot boolean := false;
 old_draft boolean := false;
 new_draft boolean := false;
 field text;
begin
 -- Trusted database maintenance and the checked private functions retain their
 -- existing authority. A JWT claim or request GUC cannot change current_user.
 if current_user not in ('anon','authenticated','service_role') then
   if tg_op='DELETE' then return old; end if;
   return new;
 end if;
 if tg_table_name='learning_objects' then
   if tg_op<>'INSERT' then old_pilot:=coalesce(old.metadata#>>'{culture,batch}'='culture-pilot-v1',false); end if;
   if tg_op<>'DELETE' then new_pilot:=coalesce(new.metadata#>>'{culture,batch}'='culture-pilot-v1',false); end if;
   if old_pilot or new_pilot then
     if tg_op<>'UPDATE' then raise exception using errcode='42501',message='culture_direct_write_forbidden'; end if;
     if not (old_pilot and new_pilot) or old.status is distinct from 'draft'
       or old.published is distinct from false or new.published is distinct from old.published
       or new.status is distinct from old.status or new.id is distinct from old.id
       or new.created_by is distinct from old.created_by or new.object_type is distinct from old.object_type
       or new.source_type is distinct from old.source_type or new.source_id is distinct from old.source_id
       or new.source_url is distinct from old.source_url
       or new.metadata#>'{culture,version}' is distinct from old.metadata#>'{culture,version}'
     then raise exception using errcode='42501',message='culture_direct_write_forbidden'; end if;
     foreach field in array array['culture_release_receipt_v1','culture_withdrawal_receipt_v1','culture_release_contract',
       'culture_credit','publication_scope','publication_basis','full_video_reviewed','content_license_verified','reviewer_id','embedding_attestation','redistribution_authorized'] loop
       if new.metadata->field is distinct from old.metadata->field then
         raise exception using errcode='42501',message='culture_direct_write_forbidden';
       end if;
     end loop;
   end if;
 else
   if tg_op<>'INSERT' then
     select true, (o.status='draft' and not o.published) into old_pilot,old_draft
     from facodi.learning_objects o where o.id=old.learning_object_id and o.metadata#>>'{culture,batch}'='culture-pilot-v1';
     old_pilot:=coalesce(old_pilot,false) or coalesce(old.metadata->>'culture_batch'='culture-pilot-v1',false);
   end if;
   if tg_op<>'DELETE' then
     select true, (o.status='draft' and not o.published) into new_pilot,new_draft
     from facodi.learning_objects o where o.id=new.learning_object_id and o.metadata#>>'{culture,batch}'='culture-pilot-v1';
     new_pilot:=coalesce(new_pilot,false) or coalesce(new.metadata->>'culture_batch'='culture-pilot-v1',false);
   end if;
   if old_pilot or new_pilot then
     if tg_op<>'UPDATE' then raise exception using errcode='42501',message='culture_direct_write_forbidden'; end if;
     if not coalesce(old_pilot and new_pilot and old_draft and new_draft,false)
       or new.id is distinct from old.id or new.learning_object_id is distinct from old.learning_object_id
       or new.metadata->'culture_batch' is distinct from old.metadata->'culture_batch'
     then raise exception using errcode='42501',message='culture_direct_write_forbidden'; end if;
     if tg_table_name='youtube_videos' then
       if old.status is distinct from 'pending' or new.status is distinct from old.status
         or new.youtube_video_id is distinct from old.youtube_video_id or new.canonical_url is distinct from old.canonical_url
       then raise exception using errcode='42501',message='culture_direct_write_forbidden'; end if;
     else
       if new.metadata->'culture_owner_authorization_v1' is distinct from old.metadata->'culture_owner_authorization_v1' then raise exception using errcode='42501',message='culture_direct_write_forbidden'; end if;
       if old.metadata ? 'culture_release_receipt_v1' or old.metadata ? 'culture_withdrawal_receipt_v1'
         or new.metadata ? 'culture_release_receipt_v1' or new.metadata ? 'culture_withdrawal_receipt_v1'
         or new.metadata->'origin' is distinct from old.metadata->'origin'
         or new.metadata->'youtube_id' is distinct from old.metadata->'youtube_id'
       then raise exception using errcode='42501',message='culture_direct_write_forbidden'; end if;
     end if;
   end if;
 end if;
 if tg_op='DELETE' then return old; end if;
 return new;
end $function$
;
CREATE OR REPLACE FUNCTION facodi_culture_private.withdraw_reviewed_cultural_video_v1(p_object uuid, p_expected_object_updated_at timestamp with time zone, p_expected_video_updated_at timestamp with time zone, p_expected_source_updated_at timestamp with time zone, p_reason text, p_confirm boolean)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
 actor uuid := auth.uid();
 obj facodi.learning_objects%rowtype;
 vid facodi.youtube_videos%rowtype;
 src facodi.external_sources%rowtype;
 decision_id uuid;
 release_receipt jsonb;
 affected integer;
begin
 if actor is null or not coalesce(facodi.is_facodi_editor(),false)
    or coalesce(auth.jwt()->>'is_anonymous','false')='true' then
   raise exception using errcode='42501',message='culture_editor_required';
 end if;
 if p_object is null or p_expected_object_updated_at is null
    or p_expected_video_updated_at is null or p_expected_source_updated_at is null
    or p_confirm is distinct from true or p_reason is null
    or char_length(btrim(p_reason)) not between 20 and 2000 then
   raise exception using errcode='22023',message='culture_withdrawal_required';
 end if;
 -- Same lock order as publication.
 select * into obj from facodi.learning_objects
 where id=p_object and object_type='video' and source_type='tube'
 and metadata#>>'{culture,batch}'='culture-pilot-v1'
 and metadata#>>'{culture,version}'='1' for update;
 if not found or obj.published is distinct from true or obj.status not in ('active','published')
    or obj.updated_at is distinct from p_expected_object_updated_at
    or coalesce(obj.metadata->>'culture_release_contract','') not in ('reviewed_video_v1','owner_authorized_reference_v1')
    or obj.metadata->>'publication_scope' is distinct from 'original_youtube_reference'
    or obj.source_id is null or obj.source_id !~ '^[A-Za-z0-9_-]{11}$'
    or obj.source_url is distinct from ('https://www.youtube.com/watch?v='||obj.source_id) then
   raise exception using errcode='PT409',message='culture_object_conflict';
 end if;
 select * into strict vid from facodi.youtube_videos where learning_object_id=obj.id for update;
 if vid.status is distinct from 'published' or vid.updated_at is distinct from p_expected_video_updated_at
    or vid.youtube_video_id is distinct from obj.source_id or vid.canonical_url is distinct from obj.source_url then
   raise exception using errcode='PT409',message='culture_video_conflict';
 end if;
 select * into strict src from facodi.external_sources where learning_object_id=obj.id
 and metadata->>'culture_batch'='culture-pilot-v1' and metadata->>'origin'='tube-o2' for update;
 release_receipt:=case when obj.metadata->>'culture_release_contract'='owner_authorized_reference_v1' then src.metadata->'culture_owner_authorization_v1' else src.metadata->'culture_release_receipt_v1' end;
 if src.updated_at is distinct from p_expected_source_updated_at
    or src.metadata ? 'culture_withdrawal_receipt_v1'
    or src.metadata->>'youtube_id' is distinct from obj.source_id
    or release_receipt->>'decision' is distinct from 'publish_original_reference'
    or release_receipt->>'object_id' is distinct from obj.id::text
    or release_receipt->>'video_id' is distinct from vid.id::text
    or release_receipt->>'youtube_id' is distinct from obj.source_id
    or nullif(release_receipt->>'id','') is null then
   raise exception using errcode='PT409',message='culture_source_conflict';
 end if;
 decision_id:=gen_random_uuid();
 update facodi.external_sources set metadata=metadata||jsonb_build_object(
   'culture_withdrawal_receipt_v1',jsonb_build_object(
    'id',decision_id,'actor_id',actor,'withdrawn_at',now(),'decision','withdraw_original_reference',
    'reason',btrim(p_reason),'release_receipt_id',release_receipt->>'id',
    'object_id',obj.id,'video_id',vid.id,'youtube_id',obj.source_id,
    'reviewed_object_updated_at',obj.updated_at,'reviewed_video_updated_at',vid.updated_at,
    'reviewed_source_updated_at',src.updated_at))
 where id=src.id and updated_at=p_expected_source_updated_at;
 get diagnostics affected=row_count;
 if affected<>1 then raise exception using errcode='PT409',message='culture_source_conflict'; end if;
 update facodi.youtube_videos set status='archived'
 where id=vid.id and status='published' and updated_at=p_expected_video_updated_at;
 get diagnostics affected=row_count;
 if affected<>1 then raise exception using errcode='PT409',message='culture_video_conflict'; end if;
 update facodi.learning_objects set status='archived',published=false
 where id=obj.id and published and updated_at=p_expected_object_updated_at;
 get diagnostics affected=row_count;
 if affected<>1 then raise exception using errcode='PT409',message='culture_object_conflict'; end if;
 return decision_id;
end
$function$
;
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
         and child.source_type='tube' and child.metadata#>>'{culture,batch}'='culture-pilot-v1'
         and child.metadata->>'culture_release_contract' in ('reviewed_video_v1','owner_authorized_reference_v1')
         and child.metadata->>'publication_scope'='original_youtube_reference'
         and y.status='published' and y.youtube_video_id=child.source_id and y.canonical_url=child.source_url
         and (select count(*) from facodi.youtube_videos yy where yy.learning_object_id=child.id)=1
         and (select count(*) from facodi.external_sources s where s.learning_object_id=child.id
             and s.metadata->>'culture_batch'='culture-pilot-v1' and s.metadata->>'origin'='tube-o2')=1
         and exists(select 1 from facodi.external_sources s where s.learning_object_id=child.id
             and s.metadata->>'culture_batch'='culture-pilot-v1' and s.metadata->>'origin'='tube-o2'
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
end $function$
;
create or replace function facodi_culture_private.publish_owner_authorized_references_v1(p_youtube_ids text[],p_authorization_reference text,p_owner_reports_full_viewing boolean default false) returns table(object_id uuid, title text) language sql security invoker set search_path='' as $fn$
with candidates as materialized (
select o.id, o.source_id,o.updated_at object_updated_at,y.id video_id,y.updated_at video_updated_at,s.id source_pk,s.updated_at source_updated_at,s.metadata source_meta,y.channel_title
from facodi.learning_objects o join facodi.youtube_videos y on y.learning_object_id=o.id join facodi.external_sources s on s.learning_object_id=o.id and s.metadata->>'culture_batch'='culture-pilot-v1'
where o.object_type='video' and o.status='draft' and not o.published and o.metadata#>>'{culture,batch}'='culture-pilot-v1'
and o.source_id ~ '^[A-Za-z0-9_-]{11}$' and o.source_url='https://www.youtube.com/watch?v='||o.source_id and y.status='pending' and y.youtube_video_id=o.source_id and y.canonical_url=o.source_url
and s.metadata->>'youtube_id'=o.source_id and s.metadata#>>'{provider_observation,outcome}'='metadata_found' and s.metadata#>>'{provider_observation,http_status}'='200'
and s.metadata#>>'{provider_observation,observed_author}'=y.channel_title and s.metadata#>>'{source_documentation,publisher_url}' like 'https://%'
and not exists(select 1 from facodi.learning_objects d where d.id<>o.id and d.published and d.object_type='video' and (d.source_id=o.source_id or d.source_url=o.source_url))
and (select count(*) from facodi.youtube_videos x where x.learning_object_id=o.id)=1
and (select count(*) from facodi.external_sources x where x.learning_object_id=o.id and x.metadata->>'culture_batch'='culture-pilot-v1')=1
and not (s.metadata ? 'culture_release_receipt_v1') and not (s.metadata ? 'culture_owner_authorization_v1')
and cardinality(p_youtube_ids) between 1 and 200 and length(btrim(p_authorization_reference)) between 20 and 2000 and o.source_id = any(p_youtube_ids) and o.source_id <> 'RXsC-xV7RMk'
for update of o,y,s
), receipts as (
update facodi.external_sources s set metadata=s.metadata||jsonb_build_object('culture_owner_authorization_v1',jsonb_build_object('id',gen_random_uuid(),'decision','publish_original_reference','authorized_at',now(),'authorization_source',p_authorization_reference,'owner_reports_full_viewing',p_owner_reports_full_viewing,'owner_reports_embedding_available',true,'independent_review_attested',false,'redistribution_authorized',false,'object_id',c.id,'video_id',c.video_id,'youtube_id',c.source_id,'provider_observation',c.source_meta->'provider_observation','source_documentation',c.source_meta->'source_documentation','rights_observation',c.source_meta->'rights_observation')) from candidates c where s.id=c.source_pk returning s.learning_object_id
), audiovisual as (
update facodi.youtube_videos y set status='published' from candidates c join receipts r on r.learning_object_id=c.id where y.id=c.video_id returning y.learning_object_id
)
update facodi.learning_objects o set status='active',published=true,metadata=o.metadata||jsonb_build_object('publication_scope','original_youtube_reference','publication_basis','owner_authorized_original_embedding','culture_release_contract','owner_authorized_reference_v1','full_video_reviewed',false,'content_license_verified',false,'culture_credit',jsonb_strip_nulls(jsonb_build_object('license',c.source_meta#>>'{rights_observation,license}','attribution',coalesce(c.source_meta#>>'{rights_observation,attribution}',c.channel_title),'source_url',coalesce(c.source_meta#>>'{rights_observation,source_url}',c.source_meta#>>'{source_documentation,publisher_url}'))),'embedding_attestation','owner_reported_available','redistribution_authorized',false,'review_scope','owner_authorized_original_reference') from candidates c join audiovisual a on a.learning_object_id=c.id where o.id=c.id returning o.id,o.title;
$fn$;
revoke all on function facodi_culture_private.publish_owner_authorized_references_v1(text[],text,boolean) from public,anon,authenticated,service_role;
comment on function facodi_culture_private.publish_owner_authorized_references_v1(text[],text,boolean) is 'Trusted database maintenance only. Explicit IDs, documented owner authorization and publisher evidence; caller must confirm embedding availability for each selected source. No redistribution or independent-review attestation.';
