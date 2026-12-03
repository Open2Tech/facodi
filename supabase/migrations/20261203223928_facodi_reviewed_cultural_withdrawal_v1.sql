-- Deployment candidate only; never execute on hosted data before integration review.
-- Withdrawal preserves the original review and all provenance; no deletion or automatic re-release.
create function facodi.withdraw_reviewed_cultural_video_v1(
 p_object uuid, p_expected_object_updated_at timestamptz,
 p_expected_video_updated_at timestamptz, p_expected_source_updated_at timestamptz,
 p_reason text, p_confirm boolean
) returns uuid language plpgsql security invoker set search_path = ''
as $function$
declare
 actor uuid := auth.uid();
 obj facodi.learning_objects%rowtype;
 vid facodi.youtube_videos%rowtype;
 src facodi.external_sources%rowtype;
 decision_id uuid;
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
    or obj.metadata->>'culture_release_contract' is distinct from 'reviewed_video_v1'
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
 if src.updated_at is distinct from p_expected_source_updated_at
    or src.metadata ? 'culture_withdrawal_receipt_v1'
    or src.metadata->>'youtube_id' is distinct from obj.source_id
    or src.metadata#>>'{culture_release_receipt_v1,decision}' is distinct from 'publish_original_reference'
    or src.metadata#>>'{culture_release_receipt_v1,object_id}' is distinct from obj.id::text
    or src.metadata#>>'{culture_release_receipt_v1,video_id}' is distinct from vid.id::text
    or src.metadata#>>'{culture_release_receipt_v1,youtube_id}' is distinct from obj.source_id
    or nullif(src.metadata#>>'{culture_release_receipt_v1,id}','') is null then
   raise exception using errcode='PT409',message='culture_source_conflict';
 end if;
 decision_id:=gen_random_uuid();
 update facodi.external_sources set metadata=metadata||jsonb_build_object(
   'culture_withdrawal_receipt_v1',jsonb_build_object(
    'id',decision_id,'actor_id',actor,'withdrawn_at',now(),'decision','withdraw_original_reference',
    'reason',btrim(p_reason),'release_receipt_id',src.metadata#>>'{culture_release_receipt_v1,id}',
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
$function$;
revoke all on function facodi.withdraw_reviewed_cultural_video_v1(uuid,timestamptz,timestamptz,timestamptz,text,boolean) from public,anon,authenticated,service_role;
grant execute on function facodi.withdraw_reviewed_cultural_video_v1(uuid,timestamptz,timestamptz,timestamptz,text,boolean) to authenticated;
