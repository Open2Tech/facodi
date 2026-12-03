-- Deployment candidate, NOT part of the automatic migration baseline.
-- Install only after a disposable database integration test and review.
-- Original-reference publication only; no curriculum or sequence approval.
create function facodi.release_reviewed_cultural_video_v1(
  p_object uuid,
  p_expected_object_updated_at timestamptz,
  p_expected_video_updated_at timestamptz,
  p_expected_source_updated_at timestamptz,
  p_review jsonb,
  p_note text
) returns uuid
language plpgsql
security invoker
set search_path = ''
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
      or p_note is null or char_length(btrim(p_note)) not between 20 and 2000
      or jsonb_typeof(p_review) is distinct from 'object'
      or not coalesce(p_review @> '{"identity_confirmed":true,"publisher_rights_confirmed":true,"audience_checked":true,"framing_checked":true,"original_source_access_checked":true,"independent_review_attested":true}'::jsonb,false)
    then raise exception using errcode='22023',message='culture_review_required'; end if;

  select * into obj from facodi.learning_objects
    where id=p_object and object_type='video' and source_type='tube'
      and metadata#>>'{culture,batch}'='culture-pilot-v1'
      and metadata#>>'{culture,version}'='1'
    for update;
  if not found or obj.status is distinct from 'draft' or obj.published is distinct from false
      or obj.created_by is not distinct from actor
      or obj.updated_at is distinct from p_expected_object_updated_at
      or obj.source_id is null or obj.source_id !~ '^[A-Za-z0-9_-]{11}$'
      or obj.source_url is distinct from ('https://www.youtube.com/watch?v='||obj.source_id)
    then raise exception using errcode='40001',message='culture_object_conflict'; end if;

  -- STRICT fails closed on zero or ambiguous rows; no alternative row is published.
  select * into strict vid from facodi.youtube_videos
    where learning_object_id=obj.id for update;
  if vid.status is distinct from 'pending'
      or vid.updated_at is distinct from p_expected_video_updated_at
      or vid.youtube_video_id is distinct from obj.source_id
      or vid.canonical_url is distinct from obj.source_url
      or vid.metadata->>'metadata_verified_from_youtube_oembed' is distinct from 'true'
      or vid.metadata#>>'{source_evidence,method}' is distinct from 'youtube_oembed'
      or vid.metadata#>>'{source_evidence,status}' is distinct from '200'
      or nullif(btrim(vid.metadata#>>'{source_evidence,title}'),'') is null
      or nullif(btrim(vid.channel_title),'') is null
      or vid.metadata#>>'{source_evidence,author}' is distinct from vid.channel_title
    then raise exception using errcode='40001',message='culture_video_conflict'; end if;

  select * into strict src from facodi.external_sources
    where learning_object_id=obj.id and metadata->>'culture_batch'='culture-pilot-v1'
      and metadata->>'origin'='tube-o2' for update;
  if src.updated_at is distinct from p_expected_source_updated_at
      or src.metadata ? 'culture_release_receipt_v1'
      or src.metadata->>'youtube_id' is distinct from obj.source_id
      or src.metadata#>>'{provider_observation,method}' is distinct from 'youtube_oembed'
      or src.metadata#>>'{provider_observation,outcome}' is distinct from 'metadata_found'
      or src.metadata#>>'{provider_observation,http_status}' is distinct from '200'
      or src.metadata#>>'{provider_observation,observed_author}' is distinct from vid.channel_title
      or src.metadata#>>'{provider_observation,observed_title}' is distinct from vid.metadata#>>'{source_evidence,title}'
      or src.metadata#>>'{rights_observation,scope}' is distinct from 'publisher_project_license'
      or nullif(btrim(src.metadata#>>'{rights_observation,license}'),'') is null
      or nullif(btrim(src.metadata#>>'{rights_observation,attribution}'),'') is null
      or not coalesce(src.metadata#>>'{rights_observation,source_url}' ~ '^https://[^[:space:]]+$',false)
    then raise exception using errcode='40001',message='culture_source_conflict'; end if;

  if exists(select 1 from facodi.learning_objects other where other.id<>obj.id
      and other.object_type='video' and other.published
      and (other.source_id=obj.source_id or other.source_url=obj.source_url))
    then raise exception using errcode='23505',message='culture_duplicate_public_reference'; end if;

  decision_id := gen_random_uuid();
  -- Audit information stays in the editor-only provenance record.
  update facodi.external_sources set metadata=metadata||jsonb_build_object(
    'culture_release_receipt_v1',jsonb_build_object(
      'id',decision_id,'reviewer_id',actor,'reviewed_at',now(),
      'decision','publish_original_reference','note',btrim(p_note),
      'review',jsonb_build_object('identity_confirmed',true,'publisher_rights_confirmed',true,
        'audience_checked',true,'framing_checked',true,'original_source_access_checked',true,
        'independent_review_attested',true),
      'object_id',obj.id,'youtube_id',obj.source_id,'video_id',vid.id,
      'reviewed_object_updated_at',obj.updated_at,'reviewed_video_updated_at',vid.updated_at,
      'reviewed_source_updated_at',src.updated_at,
      'rights_observation',src.metadata->'rights_observation',
      'provider_observation',src.metadata->'provider_observation',
      'full_content_reviewed',false,'curricular_approval',false))
  where id=src.id and updated_at=p_expected_source_updated_at;
  get diagnostics affected=row_count;
  if affected<>1 then raise exception using errcode='40001',message='culture_source_conflict'; end if;

  update facodi.youtube_videos set status='published'
  where id=vid.id and status='pending' and updated_at=p_expected_video_updated_at;
  get diagnostics affected=row_count;
  if affected<>1 then raise exception using errcode='40001',message='culture_video_conflict'; end if;

  -- Only non-identifying public provenance; no reviewer name, note or private receipt payload.
  update facodi.learning_objects set status='active',published=true,
    metadata=metadata||jsonb_build_object('publication_scope','original_youtube_reference',
      'publication_basis','explicit_cultural_editor_review',
      'culture_release_contract','reviewed_video_v1',
      'culture_credit',jsonb_build_object(
        'license',src.metadata#>>'{rights_observation,license}',
        'attribution',src.metadata#>>'{rights_observation,attribution}',
        'source_url',src.metadata#>>'{rights_observation,source_url}'),
      'full_video_reviewed',false,'content_license_verified',false)
  where id=obj.id and status='draft' and not published and updated_at=p_expected_object_updated_at;
  get diagnostics affected=row_count;
  if affected<>1 then raise exception using errcode='40001',message='culture_object_conflict'; end if;

  return decision_id;
end
$function$;
revoke all on function facodi.release_reviewed_cultural_video_v1(uuid,timestamptz,timestamptz,timestamptz,jsonb,text) from public,anon,authenticated,service_role;
grant execute on function facodi.release_reviewed_cultural_video_v1(uuid,timestamptz,timestamptz,timestamptz,jsonb,text) to authenticated;
