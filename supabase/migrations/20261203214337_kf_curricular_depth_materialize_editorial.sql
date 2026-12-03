SET LOCAL lock_timeout='2s';
SET LOCAL statement_timeout='20s';
-- Materialize public editorial playlist eligibility once; preserve all visibility predicates and output columns.
CREATE OR REPLACE VIEW facodi.kf_curricular_depth_rows_v1 AS
WITH public_links AS MATERIALIZED (
         SELECT learning_object_relations.parent_object_id,
            learning_object_relations.child_object_id
           FROM facodi.learning_object_relations
          WHERE learning_object_relations.relation_type = 'contains'::text AND (learning_object_relations.relation_type = 'contains'::text AND learning_object_relations.created_by_mechanism = 'verified_external_reading_curation'::text AND (learning_object_relations.metadata ->> 'review_status'::text) = 'approved'::text AND (learning_object_relations.metadata ->> 'review_scope'::text) = 'external_landing_page'::text AND (EXISTS ( SELECT 1
                   FROM facodi.learning_objects p_1
                  WHERE p_1.id = learning_object_relations.parent_object_id AND p_1.published AND (p_1.status = ANY (ARRAY['active'::text, 'published'::text])) AND p_1.object_type = 'curricular_unit'::text)) AND (EXISTS ( SELECT 1
                   FROM facodi.learning_objects child
                  WHERE child.id = learning_object_relations.child_object_id AND child.published AND (child.status = ANY (ARRAY['active'::text, 'published'::text])) AND child.object_type = 'external_resource'::text)) OR learning_object_relations.relation_type = 'contains'::text AND learning_object_relations.created_by_mechanism = 'curricular_content_reuse_v1'::text AND ((learning_object_relations.metadata ->> 'basis'::text) = ANY (ARRAY['same_institution_code_title'::text, 'reviewed_shared_curricular_topics'::text])) AND (EXISTS ( SELECT 1
                   FROM facodi.curricular_units tu
                     JOIN facodi.courses tc ON tc.id = tu.course_id
                     JOIN facodi.curricular_units du ON du.learning_object_id::text = (learning_object_relations.metadata ->> 'donor_object_id'::text)
                     JOIN facodi.courses dc ON dc.id = du.course_id
                     JOIN facodi.learning_objects tp ON tp.id = tu.learning_object_id
                     JOIN facodi.learning_objects dp ON dp.id = du.learning_object_id
                  WHERE tu.learning_object_id = learning_object_relations.parent_object_id AND du.id <> tu.id AND tu.code = (learning_object_relations.metadata ->> 'target_unit_code'::text) AND du.code = (learning_object_relations.metadata ->> 'donor_unit_code'::text) AND dc.slug = (learning_object_relations.metadata ->> 'donor_course'::text) AND lower(btrim(tu.title)) = lower(btrim(du.title)) AND NULLIF(btrim(tc.institution), ''::text) IS NOT NULL AND tc.institution = dc.institution AND ((learning_object_relations.metadata ->> 'basis'::text) = 'reviewed_shared_curricular_topics'::text OR tu.code = du.code) AND tu.published AND du.published AND tc.published AND dc.published AND tp.published AND dp.published AND tu.status = 'active'::text AND du.status = 'active'::text AND tc.status = 'active'::text AND dc.status = 'active'::text AND tp.status = 'active'::text AND dp.status = 'active'::text)) AND (EXISTS ( SELECT 1
                   FROM facodi.learning_objects child
                  WHERE child.id = learning_object_relations.child_object_id AND (child.object_type = ANY (ARRAY['playlist'::text, 'module'::text, 'document'::text, 'external_resource'::text])) AND child.published AND child.status = 'active'::text)) OR learning_object_relations.relation_type = 'contains'::text AND (learning_object_relations.metadata ->> 'review_status'::text) = 'approved'::text AND (learning_object_relations.metadata ->> 'review_scope'::text) = 'playlist_item_editorial_approval'::text AND (EXISTS ( SELECT 1
                   FROM facodi.learning_objects p_1
                  WHERE p_1.id = learning_object_relations.parent_object_id AND p_1.object_type = 'curricular_unit'::text AND p_1.published AND p_1.status = 'active'::text)) AND (EXISTS ( SELECT 1
                   FROM facodi.learning_objects c_1
                  WHERE c_1.id = learning_object_relations.child_object_id AND c_1.object_type = 'video'::text AND c_1.published AND c_1.status = 'active'::text)) OR learning_object_relations.relation_type = 'contains'::text AND learning_object_relations.created_by_mechanism = 'kf_curation_release_v1'::text AND (learning_object_relations.metadata ->> 'review_status'::text) = 'approved'::text AND (learning_object_relations.metadata ->> 'review_scope'::text) = 'kf_curated_original_reference'::text AND (learning_object_relations.metadata ->> 'publication_scope'::text) = 'original_youtube_reference'::text AND COALESCE(learning_object_relations.metadata ->> 'kf_release_receipt_id'::text, ''::text) ~ '^[0-9a-f-]{36}$'::text AND (EXISTS ( SELECT 1
                   FROM facodi.learning_objects p_1
                     JOIN facodi.curricular_units u_1 ON u_1.learning_object_id = p_1.id
                     JOIN facodi.courses c_1 ON c_1.id = u_1.course_id
                  WHERE p_1.id = learning_object_relations.parent_object_id AND p_1.published AND p_1.status = 'active'::text AND p_1.object_type = 'curricular_unit'::text AND u_1.published AND u_1.status = 'active'::text AND c_1.published AND c_1.status = 'active'::text)) AND (EXISTS ( SELECT 1
                   FROM facodi.learning_objects o_1
                  WHERE o_1.id = learning_object_relations.child_object_id AND o_1.published AND o_1.status = 'active'::text AND o_1.object_type = 'video'::text AND o_1.source_url = ('https://www.youtube.com/watch?v='::text || o_1.source_id))) OR learning_object_relations.relation_type = 'contains'::text AND (learning_object_relations.created_by_mechanism = 'structured_catalog_import'::text OR (learning_object_relations.metadata ->> 'review_status'::text) = 'approved'::text AND ((learning_object_relations.metadata ->> 'review_scope'::text) = 'title_and_channel_only'::text OR learning_object_relations.created_by_mechanism = 'existing_public_playlist_mapping'::text)) AND (EXISTS ( SELECT 1
                   FROM facodi.learning_objects p_1
                  WHERE p_1.id = learning_object_relations.parent_object_id AND p_1.published = true AND (p_1.status = ANY (ARRAY['active'::text, 'published'::text])))) AND (EXISTS ( SELECT 1
                   FROM facodi.learning_objects ch
                  WHERE ch.id = learning_object_relations.child_object_id AND ch.published = true AND (ch.status = ANY (ARRAY['active'::text, 'published'::text])))) OR learning_object_relations.relation_type = 'contains'::text AND learning_object_relations.created_by_mechanism = 'resource_suggestion_review'::text AND (learning_object_relations.metadata ->> 'review_status'::text) = 'approved'::text AND (EXISTS ( SELECT 1
                   FROM facodi.learning_objects p_1
                  WHERE p_1.id = learning_object_relations.parent_object_id AND p_1.object_type = 'curricular_unit'::text AND p_1.published AND (p_1.status = ANY (ARRAY['active'::text, 'published'::text])))) AND (EXISTS ( SELECT 1
                   FROM facodi.learning_objects ch
                  WHERE ch.id = learning_object_relations.child_object_id AND ch.published AND (ch.status = ANY (ARRAY['active'::text, 'published'::text])))))
        ), public_editorial AS MATERIALIZED (
         SELECT p_1.id
           FROM facodi.learning_objects p_1
          WHERE p_1.object_type = 'playlist'::text AND p_1.published AND p_1.status = 'active'::text AND (p_1.metadata ->> 'playlist_type'::text) = 'facodi_owned_editorial_sequence'::text AND (EXISTS ( SELECT 1
                   FROM public_links r_1
                     JOIN facodi.learning_objects ch ON ch.id = r_1.child_object_id
                  WHERE r_1.parent_object_id = p_1.id AND ch.object_type = 'video'::text AND ch.published AND ch.status = 'active'::text))
        )
 SELECT u.id AS unit_id,
    u.learning_object_id,
    u.title AS unit_title,
    u.code AS unit_code,
    c.slug AS course_slug,
    c.title AS course_title,
    u.language,
    u.source_url,
    translate(lower(u.title), 'áàâãéêíóôõúç'::text, 'aaaaeeiooouc'::text) ~ '(^|[^a-z])(estagio|projeto|projecto|dissertacao|tese|opcao|optativa|seminario|praticas profissionais)([^a-z]|$)'::text OR lower(u.title) ~~ 'outra (%'::text AS modality_specific,
    count(DISTINCT o.id) AS materials,
    count(DISTINCT o.id) FILTER (WHERE o.object_type = ANY (ARRAY['playlist'::text, 'video'::text])) AS av,
    count(DISTINCT o.id) FILTER (WHERE e.id IS NOT NULL) AS editorial,
    count(DISTINCT o.id) FILTER (WHERE o.object_type = ANY (ARRAY['module'::text, 'document'::text])) AS structured,
    count(DISTINCT o.id) FILTER (WHERE o.object_type = 'video'::text) AS video_count,
    count(DISTINCT o.id) FILTER (WHERE o.object_type = 'playlist'::text) AS playlist_count,
    count(DISTINCT o.id) FILTER (WHERE o.object_type = 'module'::text) AS module_count,
    count(DISTINCT o.id) FILTER (WHERE o.object_type = 'document'::text) AS document_count,
    count(DISTINCT o.id) FILTER (WHERE o.object_type = 'external_resource'::text) AS external_resource_count,
    COALESCE(array_agg(DISTINCT o.id) FILTER (WHERE o.id IS NOT NULL), ARRAY[]::uuid[]) AS material_ids
   FROM facodi.curricular_units u
     JOIN facodi.courses c ON c.id = u.course_id
     JOIN facodi.learning_objects p ON p.id = u.learning_object_id
     LEFT JOIN public_links r ON r.parent_object_id = u.learning_object_id
     LEFT JOIN facodi.learning_objects o ON o.id = r.child_object_id AND o.published AND o.status = 'active'::text AND (o.object_type = ANY (ARRAY['playlist'::text, 'module'::text, 'document'::text, 'external_resource'::text, 'video'::text]))
     LEFT JOIN public_editorial e ON e.id = o.id
  WHERE u.published AND u.status = 'active'::text AND c.published AND c.status = 'active'::text AND p.published AND p.status = 'active'::text
  GROUP BY u.id, u.learning_object_id, u.title, u.code, c.slug, c.title, u.language, u.source_url;
