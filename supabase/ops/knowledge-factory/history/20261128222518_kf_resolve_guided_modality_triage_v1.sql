create or replace view facodi.kf_curricular_triage_v1 with (security_invoker=true) as
select t.unit_id,t.learning_object_id,t.unit_title,t.course_slug,t.course_title,t.language,t.source_url,t.route,d.materials as public_direct_relations
from (SELECT u.id AS unit_id,
    u.learning_object_id,
    u.title AS unit_title,
    c.slug AS course_slug,
    c.title AS course_title,
    u.language,
    u.source_url,
        CASE
            WHEN lower(unaccent(u.title)) ~ '(^|[^a-z])(estagio|projeto|projecto|dissertacao|tese|opcao|optativa|seminario|praticas profissionais)([^a-z]|$)'::text THEN 'modality_review'::text
            WHEN length(TRIM(BOTH FROM u.title)) < 5 THEN 'manual_review'::text
            ELSE 'resource_discovery'::text
        END AS route,
    ( SELECT count(*) AS count
           FROM facodi.kf_odoo_mirror_links_v1 r
          WHERE r.parent_object_id = u.learning_object_id) AS public_direct_relations
   FROM facodi.curricular_units u
     JOIN facodi.courses c ON c.id = u.course_id
  WHERE u.published AND c.published AND NOT (EXISTS ( SELECT 1
           FROM facodi.learning_object_relations r
             JOIN facodi.learning_objects o ON o.id = r.child_object_id
          WHERE r.parent_object_id = u.learning_object_id AND r.relation_type = 'contains'::text AND o.object_type = 'playlist'::text AND o.published)) AND NOT (EXISTS ( SELECT 1
           FROM facodi.unit_videos v
          WHERE v.curricular_unit_id = u.id))) t
join facodi.kf_curricular_depth_rows_v1 d on d.unit_id=t.unit_id
where not (d.modality_specific and d.structured>0)
and not (d.materials=0 and (translate(lower(d.unit_title),'áàâãéêíóôõúç','aaaaeeiooouc') like 'opcao a escolher%' or lower(d.unit_title) like 'outra (definida anualmente%'));

