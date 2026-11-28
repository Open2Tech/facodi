-- Keep automatic publication in the canonical FACODI catalogue.
CREATE OR REPLACE FUNCTION facodi.auto_publish_resource_suggestion(p_job_id uuid, p_lease_token uuid, p_unit_ids uuid[], p_reason text, p_evidence jsonb DEFAULT '{}'::jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare
  v_suggestion facodi.resource_suggestions%rowtype;
  v_course uuid;
  v_unit uuid;
  v_unit_title text;
  v_unit_object uuid;
  v_object uuid;
  v_slug text;
  v_public boolean;
  v_reused boolean := false;
  v_video text;
  v_channel text;
  v_duration integer;
  v_published_at timestamptz;
begin
  if not exists (select 1 from facodi.analysis_jobs where id = p_job_id and lease_token = p_lease_token
    and status = 'running' and lease_expires_at > now()) then
    return jsonb_build_object('outcome', 'skipped', 'reason', 'lease_lost');
  end if;
  if not coalesce((select auto_publish_enabled from facodi.suggestion_pipeline_settings where id), false) then
    return jsonb_build_object('outcome', 'review', 'reason', 'auto_publish_disabled');
  end if;

  select s.* into v_suggestion from facodi.resource_suggestions s
  join facodi.analysis_jobs j on j.resource_suggestion_id = s.id
  where j.id = p_job_id for update of s;
  if not found or v_suggestion.status not in ('pending', 'duplicate') then
    return jsonb_build_object('outcome', 'skipped', 'reason', 'already_reviewed');
  end if;

  v_video := substring(v_suggestion.canonical_url from '^https://www\.youtube\.com/watch\?v=([A-Za-z0-9_-]{11})$');
  if v_video is null then
    return jsonb_build_object('outcome', 'review', 'reason', 'not_a_video');
  end if;
  v_course := coalesce(v_suggestion.course_id,
    (select course_id from facodi.curricular_units where id = v_suggestion.curricular_unit_id));
  if v_course is null then
    return jsonb_build_object('outcome', 'review', 'reason', 'no_course');
  end if;
  -- Screening rejects every duplicate; only a restricted licence blocks reuse of a public resource.
  if v_suggestion.screening ->> 'license' = 'restricted'
    or (v_suggestion.screening ->> 'recommendation' = 'reject' and v_suggestion.status <> 'duplicate') then
    return jsonb_build_object('outcome', 'review', 'reason', 'screening');
  end if;

  -- First proposal, in the AI's order, that is a public unit of the learner's course.
  select u.id, u.title, u.learning_object_id into v_unit, v_unit_title, v_unit_object
  from unnest(p_unit_ids) with ordinality proposal (id, position)
  join facodi.curricular_units u on u.id = proposal.id
  join facodi.courses c on c.id = u.course_id
  join facodi.learning_objects unit_object on unit_object.id = u.learning_object_id
  where u.status = 'active' and c.published and c.status = 'active' and u.course_id = v_course
    and unit_object.published and unit_object.status in ('active', 'published')
  order by proposal.position
  limit 1;
  if v_unit is null then
    return jsonb_build_object('outcome', 'review', 'reason', 'no_strong_match_in_course');
  end if;

  -- Concurrent suggestions of the same video wait here, then find the object created first.
  perform pg_advisory_xact_lock(hashtextextended('facodi:youtube:' || v_video, 0));

  select lo.id, lo.published and lo.status in ('active', 'published') into v_object, v_public
  from facodi.learning_objects lo
  where lo.id in (select yv.learning_object_id from facodi.youtube_videos yv where yv.youtube_video_id = v_video)
    or (lo.source_type = 'youtube' and lo.source_id = v_video)
    or lo.metadata ->> 'youtube_video_id' = v_video
    or (lo.source_url is not null and facodi.normalize_resource_url(lo.source_url) = v_suggestion.canonical_url)
  order by lo.published desc, lo.created_at
  limit 1;
  -- An existing draft or archive is an editorial decision the pipeline must not override.
  if v_object is not null and not v_public then
    return jsonb_build_object('outcome', 'review', 'reason', 'existing_not_public');
  end if;
  v_reused := v_object is not null;

  v_channel := coalesce(nullif(left(btrim(p_evidence ->> 'channel_title'), 120), ''), v_suggestion.author);
  v_duration := case when jsonb_typeof(p_evidence -> 'duration_seconds') = 'number'
    and (p_evidence ->> 'duration_seconds')::numeric between 0 and 86400
    then (p_evidence ->> 'duration_seconds')::numeric::integer end;
  v_published_at := case when p_evidence ->> 'published_at' ~ '^\d{4}-\d{2}-\d{2}'
    then (p_evidence ->> 'published_at')::timestamptz end;

  if v_object is null then
    v_slug := left(btrim(regexp_replace(lower(extensions.unaccent('extensions.unaccent'::regdictionary,
      v_suggestion.title)), '[^a-z0-9]+', '-', 'g'), '-'), 60);
    v_slug := coalesce(nullif(btrim(v_slug, '-'), ''), 'recurso') || '-' || left(v_suggestion.id::text, 8);
    insert into facodi.learning_objects
      (id, object_type, title, slug, description, tags, keywords, language, status, published,
       source_type, source_id, source_url, metadata)
    values (
      gen_random_uuid(),
      'video', v_suggestion.title, v_slug,
      concat('Vídeo educativo', ' do canal ' || v_channel, ', publicado no YouTube. Sugerido pela comunidade FACODI ',
        'e associado a «', v_unit_title, '». Consulte a gravação original na plataforma do autor.'),
      v_suggestion.tags, v_suggestion.tags, coalesce(v_suggestion.language, 'und'), 'active', true,
      'youtube', v_video, v_suggestion.canonical_url,
      jsonb_strip_nulls(jsonb_build_object(
        'origin', 'resource_suggestion',
        'resource_suggestion_id', v_suggestion.id,
        'analysis_job_id', p_job_id,
        'published_by', 'automatic_analysis',
        'evidence_level', p_evidence ->> 'level',
        'provider', v_suggestion.provider,
        'author', v_channel,
        'channel_name', v_channel,
        'youtube_video_id', v_video,
        'duration_seconds', v_duration,
        'thumbnail_url', v_suggestion.thumbnail_url,
        'license_label', v_suggestion.license,
        'license_declared_by_submitter', true,
        'content_license_verified', false,
        'video_fully_reviewed', false,
        'publication_type', 'external_reference_link_only',
        'copyright_redistribution_assumed', false)))
    returning id, slug into v_object, v_slug;
  else
    select slug into v_slug from facodi.learning_objects where id = v_object;
  end if;

  -- One YouTube record per video id; an existing record keeps its object and curated fields.
  insert into facodi.youtube_videos
    (learning_object_id, youtube_video_id, canonical_url, title, description, channel_id, channel_title,
     duration_seconds, published_at, thumbnails, tags, language, metadata, status)
  values (v_object, v_video, v_suggestion.canonical_url, v_suggestion.title,
    nullif(left(btrim(p_evidence ->> 'description'), 3000), ''),
    case when p_evidence ->> 'channel_id' ~ '^UC[A-Za-z0-9_-]{22}$' then p_evidence ->> 'channel_id' end,
    v_channel, v_duration, v_published_at,
    jsonb_build_object('high', jsonb_build_object('url', 'https://i.ytimg.com/vi/' || v_video || '/hqdefault.jpg')),
    coalesce(v_suggestion.tags, '{}'), coalesce(v_suggestion.language, 'und'),
    jsonb_build_object('source', 'resource_suggestion', 'resource_suggestion_id', v_suggestion.id,
      'analysis_job_id', p_job_id, 'video_fully_reviewed', false, 'content_license_verified', false),
    'published')
  on conflict (youtube_video_id) do update set
    learning_object_id = coalesce(facodi.youtube_videos.learning_object_id, excluded.learning_object_id),
    description = coalesce(facodi.youtube_videos.description, excluded.description),
    channel_id = coalesce(facodi.youtube_videos.channel_id, excluded.channel_id),
    channel_title = coalesce(facodi.youtube_videos.channel_title, excluded.channel_title),
    duration_seconds = coalesce(facodi.youtube_videos.duration_seconds, excluded.duration_seconds),
    published_at = coalesce(facodi.youtube_videos.published_at, excluded.published_at),
    status = 'published';

  insert into facodi.external_sources (learning_object_id, source_type, external_id, source_url, title, metadata)
  values (v_object, 'youtube', v_video, v_suggestion.canonical_url, v_suggestion.title,
    jsonb_build_object('source', 'resource_suggestion', 'resource_suggestion_id', v_suggestion.id))
  on conflict do nothing;

  insert into facodi.learning_object_relations
    (parent_object_id, child_object_id, relation_type, created_by_mechanism, metadata)
  values (v_unit_object, v_object, 'contains', 'resource_suggestion_review',
    jsonb_build_object('review_status', 'approved', 'review_scope', 'resource_suggestion',
      'resource_suggestion_id', v_suggestion.id, 'decided_by', 'automatic_analysis',
      'analysis_job_id', p_job_id, 'evidence_level', p_evidence ->> 'level', 'reason', left(p_reason, 280)))
  on conflict (parent_object_id, child_object_id, relation_type) do nothing;

  insert into facodi.learning_object_tags (learning_object_id, tag_id)
  select v_object, t.id
  from facodi.curricular_units u join facodi.courses c on c.id = u.course_id
  join facodi.tags t on t.slug in ('uc-' || u.code, 'curso-' || lower(c.code))
  where u.id = v_unit
  on conflict do nothing;

  perform facodi.enrich_auto_published_object(v_object, p_job_id, p_evidence);

  update facodi.resource_suggestions set
    status = 'approved', curricular_unit_id = v_unit, learning_object_id = v_object, reviewed_at = now()
  where id = v_suggestion.id;

  return jsonb_build_object('outcome', 'published', 'object_id', v_object, 'object_slug', v_slug,
    'unit_id', v_unit, 'reused', v_reused);
end
$function$;
