alter policy facodi_public_read_curricular_reuse_playlists on facodi.learning_object_relations using (((relation_type = 'contains'::text) AND ((created_by_mechanism = 'curricular_content_reuse_v1'::text) AND ((metadata ->> 'basis'::text) = ANY (ARRAY['same_institution_code_title'::text, 'reviewed_shared_curricular_topics'::text])) AND (EXISTS ( SELECT 1
   FROM (((((facodi.curricular_units tu
     JOIN facodi.courses tc ON ((tc.id = tu.course_id)))
     JOIN facodi.curricular_units du ON (((du.learning_object_id)::text = (learning_object_relations.metadata ->> 'donor_object_id'::text))))
     JOIN facodi.courses dc ON ((dc.id = du.course_id)))
     JOIN facodi.learning_objects tp ON ((tp.id = tu.learning_object_id)))
     JOIN facodi.learning_objects dp ON ((dp.id = du.learning_object_id)))
  WHERE ((tu.learning_object_id = learning_object_relations.parent_object_id) AND (du.id <> tu.id) AND (tu.code = (learning_object_relations.metadata ->> 'target_unit_code'::text)) AND (du.code = (learning_object_relations.metadata ->> 'donor_unit_code'::text)) AND (dc.slug = (learning_object_relations.metadata ->> 'donor_course'::text)) AND (lower(btrim(tu.title)) = lower(btrim(du.title))) AND (NULLIF(btrim(tc.institution), ''::text) IS NOT NULL) AND (tc.institution = dc.institution) AND (((learning_object_relations.metadata ->> 'basis'::text) = 'reviewed_shared_curricular_topics'::text) OR (tu.code = du.code)) AND tu.published AND du.published AND tc.published AND dc.published AND tp.published AND dp.published AND (tu.status = 'active'::text) AND (du.status = 'active'::text) AND (tc.status = 'active'::text) AND (dc.status = 'active'::text) AND (tp.status = 'active'::text) AND (dp.status = 'active'::text))))) AND (EXISTS ( SELECT 1
   FROM facodi.learning_objects child
  WHERE ((child.id = learning_object_relations.child_object_id) AND (child.object_type in ('playlist','module','document','external_resource')) AND child.published AND (child.status = 'active'::text))))));

