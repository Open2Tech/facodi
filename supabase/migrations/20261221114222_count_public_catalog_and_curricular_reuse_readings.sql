CREATE OR REPLACE VIEW facodi.course_unit_content_coverage WITH (security_invoker=true) AS  SELECT c.id AS course_id,
    c.code AS course_code,
    u.id AS curricular_unit_id,
    u.learning_object_id AS curricular_unit_object_id,
    u.code AS curricular_unit_code,
    u.title AS curricular_unit_title,
    u.year,
    u.semester,
    u.metadata ->> 'curricular_category'::text AS curricular_category,
    u.metadata ->> 'elective_group'::text AS elective_group,
        CASE
            WHEN jsonb_typeof(u.metadata -> 'official_hours'::text) = 'number'::text THEN (u.metadata ->> 'official_hours'::text)::numeric
            ELSE NULL::numeric
        END AS official_hours,
    a.video_count,
    a.reading_count,
    a.collection_count,
        CASE
            WHEN a.video_count > 0 AND a.reading_count > 0 THEN 'video_and_reading'::text
            WHEN a.video_count > 0 THEN 'video_only'::text
            WHEN a.reading_count > 0 THEN 'reading_only'::text
            ELSE 'no_approved_resources'::text
        END AS coverage_status,
    facodi.get_public_editorial_sequence_count_v1(u.id) AS sequence_count
   FROM facodi.courses c
     JOIN facodi.curricular_units u ON u.course_id = c.id
     CROSS JOIN LATERAL ( WITH direct AS MATERIALIZED (
                 SELECT child.id,
                    child.object_type
                   FROM facodi.learning_object_relations r
                     JOIN facodi.learning_objects child ON child.id = r.child_object_id
                  WHERE r.parent_object_id = u.learning_object_id AND r.relation_type = 'contains'::text AND ((r.metadata ->> 'review_status'::text) = 'approved'::text OR (child.object_type = 'external_resource' AND r.metadata->>'review_status' IS NULL AND (CASE WHEN r.created_by_mechanism='curricular_content_reuse_v1' AND r.metadata->>'basis' IN ('same_institution_code_title','reviewed_shared_curricular_topics') THEN facodi_relation_policy.facodi_public_read_curricular_reuse_playlists(r.parent_object_id,r.child_object_id,r.relation_type,r.created_by_mechanism,r.metadata) WHEN r.created_by_mechanism='structured_catalog_import' THEN EXISTS (SELECT 1 FROM facodi.learning_objects p WHERE p.id=u.learning_object_id AND p.published AND p.status IN ('active','published') AND p.object_type='curricular_unit') ELSE false END)) OR c.slug = 'usp-cinema-audiovisual'::text AND (r.metadata ->> 'publication_batch'::text) = 'usp_audiovisual_public_preview_v1'::text AND (r.metadata ->> 'publication_review_status'::text) = 'approved_reference_preview'::text AND (r.metadata ->> 'review_status'::text) IS NULL AND (child.object_type = ANY (ARRAY['external_resource'::text, 'video'::text])) AND (EXISTS ( SELECT 1
                           FROM facodi.learning_objects parent
                          WHERE parent.id = u.learning_object_id AND parent.published AND (parent.status = ANY (ARRAY['active'::text, 'published'::text])) AND parent.object_type = 'curricular_unit'::text AND (parent.metadata ->> 'publication_batch'::text) = 'usp_audiovisual_public_preview_v1'::text))) AND child.published = true AND (child.status = ANY (ARRAY['active'::text, 'published'::text]))
                )
         SELECT count(DISTINCT x.id) FILTER (WHERE x.object_type = 'video'::text)::integer AS video_count,
            count(DISTINCT x.id) FILTER (WHERE x.object_type = 'external_resource'::text)::integer AS reading_count,
            count(DISTINCT x.id) FILTER (WHERE x.object_type = 'collection'::text)::integer AS collection_count
           FROM ( SELECT direct.id,
                    direct.object_type
                   FROM direct
                UNION ALL
                 SELECT v.id,
                    v.object_type
                   FROM direct d
                     JOIN facodi.learning_object_relations pr ON pr.parent_object_id = d.id AND pr.relation_type = 'contains'::text AND (pr.metadata ->> 'review_status'::text) = 'approved'::text
                     JOIN facodi.learning_objects v ON v.id = pr.child_object_id AND v.published = true AND (v.status = ANY (ARRAY['active'::text, 'published'::text])) AND v.object_type = 'video'::text
                  WHERE d.object_type = 'playlist'::text AND c.slug ~~ 'idiomas-%'::text) x) a
  WHERE c.published = true AND c.status = 'active'::text AND u.published = true AND u.status = 'active'::text;
