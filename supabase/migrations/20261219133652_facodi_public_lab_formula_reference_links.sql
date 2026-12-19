-- Publish only explicitly curated supplemental Lab formula links, never unrelated relations.
create policy facodi_public_read_lab_formula_links
on facodi.learning_object_relations
for select to anon, authenticated
using (
  relation_type = 'contains'
  and created_by_mechanism = 'facodi_lab_formula_reference_v1'
  and metadata->>'publication_scope' = 'supplementary_formula_reference'
  and exists (
    select 1 from facodi.learning_objects p
      join facodi.curricular_units u on u.learning_object_id = p.id
      join facodi.courses c on c.id = u.course_id
    where p.id = learning_object_relations.parent_object_id
      and p.object_type = 'curricular_unit' and p.published and p.status in ('active','published')
      and u.published and u.status = 'active' and c.published and c.status = 'active'
  )
  and exists (
    select 1 from facodi.learning_objects ch
    where ch.id = learning_object_relations.child_object_id
      and ch.object_type = 'module' and ch.published and ch.status in ('active','published')
      and ch.source_type = 'manual'
      and ch.metadata->>'resource_kind' = 'formula_reference'
      and ch.metadata->>'module_kind' = 'original_facodi_lab'
      and ch.metadata->>'official_curriculum_status' = 'independent_supplement_not_homologated'
  )
);

-- Mark only existing curated formula-to-UC links of the initial Lab release.
update facodi.learning_object_relations r
set created_by_mechanism = 'facodi_lab_formula_reference_v1',
    metadata = coalesce(r.metadata, '{}'::jsonb) || '{"publication_scope":"supplementary_formula_reference"}'::jsonb
where r.relation_type = 'contains'
  and r.created_by_mechanism is null
  and exists (
    select 1 from facodi.learning_objects ch
    where ch.id = r.child_object_id
      and ch.slug in ('facodi-lab-formulas-uteis-analise-matematica-i','facodi-lab-formulas-uteis-analise-matematica-ii','facodi-lab-formulas-uteis-algebra-linear','facodi-lab-formulas-uteis-probabilidades-estatistica','facodi-lab-formulas-uteis-fisica')
      and ch.object_type = 'module' and ch.published and ch.status in ('active','published')
      and ch.metadata->>'resource_kind' = 'formula_reference'
      and ch.metadata->>'module_kind' = 'original_facodi_lab'
  )
  and exists (select 1 from facodi.curricular_units u join facodi.courses c on c.id=u.course_id where u.learning_object_id=r.parent_object_id and u.published and u.status='active' and c.published and c.status='active');
;
