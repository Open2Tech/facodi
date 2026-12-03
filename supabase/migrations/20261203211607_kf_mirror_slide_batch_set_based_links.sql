SET LOCAL lock_timeout = '2s';
SET LOCAL statement_timeout = '20s';
-- Set-based HTML link aggregation for the full-catalog slide batch only.
-- Keep the existing retirement/release views and publication predicates unchanged.
CREATE VIEW facodi.kf_odoo_mirror_slides_batch_v1 WITH (security_invoker = true) AS
 WITH mirror_links AS MATERIALIZED (
 SELECT r.parent_object_id, c.canonical_url, c.title, r.position,
 row_number() over(partition by r.parent_object_id order by r.position,c.title) rn
 FROM facodi.kf_odoo_mirror_links_v1 r
 JOIN facodi.kf_odoo_mirror_objects_v1 c ON c.id=r.child_object_id
), link_lists AS MATERIALIZED (
 SELECT parent_object_id, string_agg('<li><a href="'||facodi.kf_mirror_escape(canonical_url)||'">'||facodi.kf_mirror_escape(title)||'</a></li>','' ORDER BY position,title) list
 FROM mirror_links WHERE rn<=60 GROUP BY parent_object_id
), entries AS (
         SELECT '__import__.facodi_mirror_uc_'::text || replace(u.id::text, '-'::text, ''::text) AS external_id,
            '__import__.facodi_mirror_course_'::text || replace(c.learning_object_id::text, '-'::text, ''::text) AS channel_key,
            u.learning_object_id AS oid,
            u.title,
            COALESCE(u.year, 0) * 10000 + COALESCE(u.semester, 0) * 1000 + COALESCE(u."position", 0) + 100 AS seq,
            10 AS priority,
            ((((('<p>Ano: '::text || COALESCE(u.year::text, '—'::text)) || ' · Semestre: '::text) || COALESCE(u.semester::text, '—'::text)) || ' · ECTS: '::text) || COALESCE(u.ects::text, '—'::text)) || '</p>'::text AS extra
           FROM facodi.curricular_units u
             JOIN facodi.courses c ON c.id = u.course_id AND c.published
             JOIN facodi.kf_odoo_mirror_objects_v1 o_1 ON o_1.id = u.learning_object_id
          WHERE u.published
        UNION ALL
         SELECT (('__import__.facodi_mirror_member_'::text || replace(p.id::text, '-'::text, ''::text)) || '_'::text) || replace(c.id::text, '-'::text, ''::text),
            '__import__.facodi_mirror_collection_'::text || replace(p.id::text, '-'::text, ''::text),
            c.id,
            c.title,
            COALESCE(r."position", 0) + 1,
                CASE
                    WHEN ((p.metadata -> 'presentation'::text) ->> 'kind'::text) = 'community_course'::text THEN 1
                    ELSE 20
                END AS "case",
            ''::text
           FROM facodi.kf_odoo_mirror_links_v1 r
             JOIN facodi.kf_odoo_mirror_objects_v1 p ON p.id = r.parent_object_id AND p.object_type = 'collection'::text
             JOIN facodi.kf_odoo_mirror_objects_v1 c ON c.id = r.child_object_id
        UNION ALL
         SELECT '__import__.facodi_mirror_object_'::text || replace(o_1.id::text, '-'::text, ''::text),
            '__import__.facodi_mirror_library_'::text || o_1.object_type,
            o_1.id,
            o_1.title,
            10,
            30,
            ''::text
           FROM facodi.kf_odoo_mirror_objects_v1 o_1
          WHERE o_1.object_type = ANY (ARRAY['video'::text, 'playlist'::text, 'document'::text, 'external_resource'::text, 'module'::text, 'topic'::text])
        )
 SELECT e.external_id,
    e.channel_key,
    e.title,
    e.seq,
    e.priority,
    ((((((((((((('<p>FACODI · '::text || facodi.kf_mirror_escape(o.object_type)) || ' · '::text) || facodi.kf_mirror_escape(o.language)) || '</p>'::text) || e.extra) || '<p><a href="'::text) || facodi.kf_mirror_escape(o.canonical_url)) || '">Abrir conteúdo completo no FACODI</a></p>'::text) ||
        CASE
            WHEN NULLIF(o.description, ''::text) IS NOT NULL THEN ('<p>'::text || facodi.kf_mirror_escape("left"(regexp_replace(o.description, '<[^>]+>'::text, ' '::text, 'g'::text), 1800))) || '</p>'::text
            ELSE ''::text
        END) ||
        CASE
            WHEN o.source_url ~ '^https://[^[:space:]<>"]+$'::text THEN ('<p><a href="'::text || facodi.kf_mirror_escape(o.source_url)) || '">Fonte original</a></p>'::text
            ELSE ''::text
        END) ||
        CASE
            WHEN links.list IS NOT NULL THEN ('<h3>Conteúdos associados</h3><ul>'::text || links.list) || '</ul><p>Consultar a página original para a lista completa e experiência interativa.</p>'::text
            ELSE ''::text
        END) || '<p>UUID: '::text) || o.id::text) || '</p>'::text AS html_content
   FROM entries e
     JOIN facodi.kf_odoo_mirror_objects_v1 o ON o.id = e.oid
 LEFT JOIN link_lists links ON links.parent_object_id=o.id;
REVOKE ALL ON facodi.kf_odoo_mirror_slides_batch_v1 FROM PUBLIC, anon, authenticated, service_role;
COMMENT ON VIEW facodi.kf_odoo_mirror_slides_batch_v1 IS 'Internal bulk mirror slide projection. Must remain equivalent to kf_odoo_mirror_slides_v1; shares its objects/links publication views. Used only for pending slide selection. No learner access.';
CREATE OR REPLACE FUNCTION facodi.kf_odoo_elearning_sync_v1(p_limit integer DEFAULT 30)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare batch jsonb; fields jsonb; rows_data jsonb; result jsonb; item jsonb; i integer; model text; phase text; lim integer:=greatest(1,least(coalesce(p_limit,30),50));
begin
 if not pg_try_advisory_xact_lock(391726,3) then return jsonb_build_object('ok',true,'phase','busy'); end if;
 -- Withdraw obsolete managed slides and channels, never touch unrelated external IDs.
 select jsonb_agg(to_jsonb(x) order by x.external_id) into batch from (select s.external_id,s.channel_key,s.model from facodi.kf_odoo_mirror_state s where s.active and s.model='slide.slide' and not exists(select 1 from facodi.kf_odoo_mirror_slides_v1 d where d.external_id=s.external_id) order by s.external_id limit lim) x;
 if batch is null then
 select jsonb_agg(to_jsonb(x) order by x.external_id) into batch from (select s.external_id,s.channel_key,s.model from facodi.kf_odoo_mirror_state s where s.active and s.model='slide.channel' and not exists(select 1 from facodi.kf_odoo_mirror_channels_v1 d where d.external_id=s.external_id) order by s.external_id limit lim) x;
 end if;
 if batch is not null then
 phase:='retire';model:=batch->0->>'model';fields:='["id","active","is_published"]'::jsonb;
 select jsonb_agg(jsonb_build_array(x->>'external_id','False','False') order by ord) into rows_data from jsonb_array_elements(batch) with ordinality t(x,ord);
 else
 -- Create / update native courses before their content.
 select jsonb_agg(to_jsonb(x) order by x.priority,x.external_id) into batch from (
 select d.*,encode(sha256(convert_to(jsonb_build_array(d.title,d.description)::text,'UTF8')),'hex') hash,coalesce(s.released and s.active,false) released
 from facodi.kf_odoo_mirror_channels_v1 d left join facodi.kf_odoo_mirror_state s on s.external_id=d.external_id
 where s.external_id is null or not s.active or s.synced_at < now()-interval '7 days' or s.content_hash is distinct from encode(sha256(convert_to(jsonb_build_array(d.title,d.description)::text,'UTF8')),'hex')
 order by d.priority,d.external_id limit lim) x;
 if batch is not null then
 phase:='channels';model:='slide.channel';fields:='["id","name","description","channel_type","visibility","enroll","is_published","active"]'::jsonb;
 select jsonb_agg(jsonb_build_array(x->>'external_id',x->>'title',x->>'description','documentation','public','public',case when x->>'released'='true' then 'True' else 'False' end,'True') order by ord) into rows_data from jsonb_array_elements(batch) with ordinality t(x,ord);
 else
 -- Release complete courses before proceeding with the next batches.
 select jsonb_agg(to_jsonb(x) order by x.external_id) into batch from (
 select s.external_id,s.channel_key,s.content_hash hash from facodi.kf_odoo_mirror_state s where s.model='slide.channel' and s.active and not s.released
 and exists(select 1 from facodi.kf_odoo_mirror_slides_v1 d where d.channel_key=s.external_id)
 and not exists(select 1 from facodi.kf_odoo_mirror_slides_v1 d left join facodi.kf_odoo_mirror_state ss on ss.external_id=d.external_id where d.channel_key=s.external_id and (ss.external_id is null or not ss.active or ss.content_hash is distinct from encode(sha256(convert_to(jsonb_build_array(d.channel_key,d.title,d.seq,d.html_content,'public-preview-v1')::text,'UTF8')),'hex')))
 order by s.external_id limit lim) x;
 if batch is not null then
 phase:='publish_channels';model:='slide.channel';fields:='["id","is_published","promote_strategy","promoted_slide_id/id"]'::jsonb;
 select jsonb_agg(jsonb_build_array(x->>'external_id','True',case when c.priority=1 then 'specific' else 'none' end,case when c.priority=1 then (select d.external_id from facodi.kf_odoo_mirror_slides_v1 d where d.channel_key=x->>'external_id' order by d.seq,d.external_id limit 1) else '' end) order by ord) into rows_data from jsonb_array_elements(batch) with ordinality t(x,ord) join facodi.kf_odoo_mirror_channels_v1 c on c.external_id=x->>'external_id';
 else
 select jsonb_agg(to_jsonb(x) order by x.priority,x.channel_key,x.seq,x.external_id) into batch from (
 select d.*,encode(sha256(convert_to(jsonb_build_array(d.channel_key,d.title,d.seq,d.html_content,'public-preview-v1')::text,'UTF8')),'hex') hash
 from facodi.kf_odoo_mirror_slides_batch_v1 d join facodi.kf_odoo_mirror_state parent on parent.external_id=d.channel_key and parent.active
 left join facodi.kf_odoo_mirror_state s on s.external_id=d.external_id
 where s.external_id is null or not s.active or s.synced_at < now()-interval '7 days' or s.content_hash is distinct from encode(sha256(convert_to(jsonb_build_array(d.channel_key,d.title,d.seq,d.html_content,'public-preview-v1')::text,'UTF8')),'hex')
 order by case when d.channel_key=(select '__import__.facodi_mirror_course_'||replace(c.learning_object_id::text,'-','') from facodi.courses c where c.slug='lesti' and c.published limit 1) then 2 else d.priority end,d.channel_key,d.seq,d.external_id limit lim) x;
 if batch is null then return jsonb_build_object('ok',true,'phase','idle'); end if;
 phase:='slides';model:='slide.slide';fields:='["id","channel_id/id","name","sequence","slide_category","html_content","is_published","active","is_preview"]'::jsonb;
 select jsonb_agg(jsonb_build_array(x->>'external_id',x->>'channel_key',x->>'title',x->>'seq','article',x->>'html_content','True','True','True') order by ord) into rows_data from jsonb_array_elements(batch) with ordinality t(x,ord);
 end if;
 end if;
 end if;
 result:=facodi.kf_odoo_mirror_load_v1(model,fields,rows_data);
 if phase='slides' and result->>'ok' is distinct from 'true' and result->>'reason'='transport_exception' then
  result:=facodi.kf_reconcile_ambiguous_mirror_slides_v1(batch);
 end if;
 if result->>'ok' is distinct from 'true' then return result||jsonb_build_object('phase',phase); end if;
 i:=0;
 for item in select x from jsonb_array_elements(batch) x loop
 if phase='retire' then update facodi.kf_odoo_mirror_state set active=false,released=false,synced_at=now() where external_id=item->>'external_id';
 elsif phase='publish_channels' then update facodi.kf_odoo_mirror_state set released=true,synced_at=now() where external_id=item->>'external_id';
 else
 insert into facodi.kf_odoo_mirror_state(external_id,model,channel_key,remote_id,content_hash,active,released)
 values(item->>'external_id',model,item->>'channel_key',(result->'ids'->>i)::integer,item->>'hash',true,case when phase='slides' then true else coalesce((item->>'released')::boolean,false) end)
 on conflict(external_id) do update set remote_id=excluded.remote_id,channel_key=excluded.channel_key,content_hash=excluded.content_hash,active=true,released=excluded.released,synced_at=now();
 end if;
 i:=i+1;
 end loop;
 return jsonb_build_object('ok',true,'phase',phase,'processed',i);
end $function$;

