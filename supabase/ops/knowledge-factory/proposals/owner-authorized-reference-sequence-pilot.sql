-- PROPOSAL ONLY. Not a migration and not applied.
-- Owner requested autonomous content publication on 2026-12-29.
-- Two exact reference-only sequences, five already-public external sources.
-- This is not independent human review, institutional approval or full curriculum coverage.
-- No grants, roles, existing review decisions, mechanisms or policies are altered.
-- Run only after isolated PostgreSQL/RLS and actual frontend review; recheck URLs and fingerprints.
-- If any assertion fails, roll back the entire transaction. Never regenerate fingerprints blindly.
begin;
set local timezone = 'UTC';
do $preflight$
declare n integer;
begin
  -- Lock exact candidate objects and relations before checking the manifest.
  perform 1 from facodi.learning_objects where id in ('f38301d5-8991-4219-b49e-1a34e314c7c2'::uuid, '088fa8d5-9ad4-47f7-9b38-047de312fd26'::uuid, '8dea01cb-65d4-4621-adf3-128bd9025d41'::uuid, 'ccf985ee-5099-44f9-b865-1c72e45ef67d'::uuid, '30a27f2f-97b2-4462-a145-a16dd35c864a'::uuid, 'a250e190-441f-46cc-b749-ddea61c5a290'::uuid, 'a9e8d78f-f178-4ef3-9337-58af45b44daa'::uuid) order by id for update;
  perform 1 from facodi.learning_object_relations where id in ('cc728a8b-0ab2-4ea9-9853-ab8fa95b3546'::uuid, '2161f7b5-4b1e-4e65-872d-b303edb49a35'::uuid, '3dd6c544-7002-4da2-9d8f-f7ac60a07deb'::uuid, 'f67ef9ea-3f68-4c27-bb6e-3081816b2465'::uuid, '0ec4548c-6be6-4ff9-8098-f670dbe75ee1'::uuid, '90984ea7-681d-4a27-b64b-f8a8c7fe1de4'::uuid, '3c2b1188-1378-457c-bc9c-1d707ab8f9d5'::uuid) order by id for update;
  perform 1 from facodi.curricular_units where learning_object_id in ('c9ea5222-98ff-4777-b987-fc7de3060882'::uuid, '930ed5d8-ffcd-4b3b-bb5f-0c1775175108'::uuid) order by id for update;
  with expected(edge_id,unit_object,module_id,course_slug,unit_code,fingerprint,child_count) as (
    values ('cc728a8b-0ab2-4ea9-9853-ab8fa95b3546'::uuid,'c9ea5222-98ff-4777-b987-fc7de3060882'::uuid,'f38301d5-8991-4219-b49e-1a34e314c7c2'::uuid,'agronomia','14591110','08469bd666e70733edc9f5db43232174d5a372166a833b4938c407eb49e3db86',2),
    ('f67ef9ea-3f68-4c27-bb6e-3081816b2465'::uuid,'930ed5d8-ffcd-4b3b-bb5f-0c1775175108'::uuid,'088fa8d5-9ad4-47f7-9b38-047de312fd26'::uuid,'usp-turismo','CRP0464','f976f6e903376e42ecbeff515a558088008431d18e3eaf23e02a266813e26f76',3)
  )
  select count(*) into n
  from expected e
  join facodi.learning_object_relations r on r.id=e.edge_id and r.parent_object_id=e.unit_object and r.child_object_id=e.module_id
  join facodi.learning_objects m on m.id=e.module_id
  join facodi.curricular_units u on u.learning_object_id=e.unit_object and u.code=e.unit_code
  join facodi.courses c on c.id=u.course_id and c.slug=e.course_slug
  where c.published and c.status='active' and u.published and u.status='active'
    and m.object_type='module' and m.status='draft' and not m.published
    and m.source_type='manual' and r.relation_type='contains' and r.created_by_mechanism='manual'
    and r.metadata->>'review_status'='thematic_candidate_pending_review'
    and r.metadata->>'review_scope'='curricular_mapping_candidate'
    and m.metadata->>'coverage_claim'='partial_only'
    and not exists(select 1 from facodi.course_editorial_review_decisions d where d.issue_key='curricular-v1:relation:'||r.id::text)
    and (select count(*) from facodi.learning_object_relations x where x.child_object_id=m.id)=1
    and (select count(*) from facodi.learning_object_relations x where x.parent_object_id=m.id and x.relation_type='contains')=e.child_count
    and encode(sha256(convert_to(jsonb_build_object('unit',to_jsonb(u),'relation',to_jsonb(r),'module',to_jsonb(m),
       'children',(select jsonb_agg(jsonb_build_object('relation',to_jsonb(x),'object',to_jsonb(o)) order by x.position,x.id)
       from facodi.learning_object_relations x join facodi.learning_objects o on o.id=x.child_object_id
       where x.parent_object_id=m.id and x.relation_type='contains'))::text,'UTF8')),'hex')=e.fingerprint;
  if n<>2 then raise exception 'Pilot manifest changed or not eligible: %/2',n; end if;
  with expected(edge_id,module_id,child_id,pos,url) as (
    values ('2161f7b5-4b1e-4e65-872d-b303edb49a35'::uuid,'f38301d5-8991-4219-b49e-1a34e314c7c2'::uuid,'8dea01cb-65d4-4621-adf3-128bd9025d41'::uuid,1,'https://www.fao.org/4/ae075e/ae075e02.htm'),
    ('3dd6c544-7002-4da2-9d8f-f7ac60a07deb'::uuid,'f38301d5-8991-4219-b49e-1a34e314c7c2'::uuid,'ccf985ee-5099-44f9-b865-1c72e45ef67d'::uuid,2,'https://www.fao.org/4/ae075e/ae075e00.htm'),
    ('0ec4548c-6be6-4ff9-8098-f670dbe75ee1'::uuid,'088fa8d5-9ad4-47f7-9b38-047de312fd26'::uuid,'30a27f2f-97b2-4462-a145-a16dd35c864a'::uuid,1,'https://revistas.usp.br/rta/pt_BR/article/view/63854'),
    ('90984ea7-681d-4a27-b64b-f8a8c7fe1de4'::uuid,'088fa8d5-9ad4-47f7-9b38-047de312fd26'::uuid,'a250e190-441f-46cc-b749-ddea61c5a290'::uuid,2,'https://www.gov.br/secom/pt-br/acesso-a-informacao/comunicabr/mapa-do-turismo-brasileiro'),
    ('3c2b1188-1378-457c-bc9c-1d707ab8f9d5'::uuid,'088fa8d5-9ad4-47f7-9b38-047de312fd26'::uuid,'a9e8d78f-f178-4ef3-9337-58af45b44daa'::uuid,3,'https://www.gov.br/turismo/pt-br/centrais-de-conteudo-/publicacoes/inventario-da-oferta-turistica')
  )
  select count(*) into n from expected e
  join facodi.learning_object_relations r on r.id=e.edge_id and r.parent_object_id=e.module_id and r.child_object_id=e.child_id and r.position=e.pos
  join facodi.learning_objects o on o.id=e.child_id and o.source_url=e.url
  where r.relation_type='contains' and r.created_by_mechanism='manual' and r.metadata->>'review_status'='pending'
    and o.object_type='external_resource' and o.published and o.status in ('active','published');
  if n<>5 then raise exception 'Pilot source manifest changed: %/5',n; end if;
end $preflight$;

-- Separate SELECT-only admission path; exact relation IDs, pairs and order.
-- CASE keeps this policy off the hot path for all other relations.
create policy facodi_public_owner_reference_sequence_pilot_20261229
on facodi.learning_object_relations for select to anon, authenticated
using (
  case when id in ('cc728a8b-0ab2-4ea9-9853-ab8fa95b3546'::uuid, '2161f7b5-4b1e-4e65-872d-b303edb49a35'::uuid, '3dd6c544-7002-4da2-9d8f-f7ac60a07deb'::uuid, 'f67ef9ea-3f68-4c27-bb6e-3081816b2465'::uuid, '0ec4548c-6be6-4ff9-8098-f670dbe75ee1'::uuid, '90984ea7-681d-4a27-b64b-f8a8c7fe1de4'::uuid, '3c2b1188-1378-457c-bc9c-1d707ab8f9d5'::uuid)
    and relation_type='contains'
    and metadata->'autonomous_reference_release'->>'batch'='owner_reference_sequence_pilot_20261229'
  then exists (
    select 1 from (values
      ('cc728a8b-0ab2-4ea9-9853-ab8fa95b3546'::uuid,'c9ea5222-98ff-4777-b987-fc7de3060882'::uuid,'f38301d5-8991-4219-b49e-1a34e314c7c2'::uuid,1106,'c9ea5222-98ff-4777-b987-fc7de3060882'::uuid,'f38301d5-8991-4219-b49e-1a34e314c7c2'::uuid,'agronomia','14591110',NULL::text),
      ('2161f7b5-4b1e-4e65-872d-b303edb49a35'::uuid,'f38301d5-8991-4219-b49e-1a34e314c7c2'::uuid,'8dea01cb-65d4-4621-adf3-128bd9025d41'::uuid,1,'c9ea5222-98ff-4777-b987-fc7de3060882'::uuid,'f38301d5-8991-4219-b49e-1a34e314c7c2'::uuid,'agronomia','14591110','https://www.fao.org/4/ae075e/ae075e02.htm'),
      ('3dd6c544-7002-4da2-9d8f-f7ac60a07deb'::uuid,'f38301d5-8991-4219-b49e-1a34e314c7c2'::uuid,'ccf985ee-5099-44f9-b865-1c72e45ef67d'::uuid,2,'c9ea5222-98ff-4777-b987-fc7de3060882'::uuid,'f38301d5-8991-4219-b49e-1a34e314c7c2'::uuid,'agronomia','14591110','https://www.fao.org/4/ae075e/ae075e00.htm'),
      ('f67ef9ea-3f68-4c27-bb6e-3081816b2465'::uuid,'930ed5d8-ffcd-4b3b-bb5f-0c1775175108'::uuid,'088fa8d5-9ad4-47f7-9b38-047de312fd26'::uuid,14,'930ed5d8-ffcd-4b3b-bb5f-0c1775175108'::uuid,'088fa8d5-9ad4-47f7-9b38-047de312fd26'::uuid,'usp-turismo','CRP0464',NULL::text),
      ('0ec4548c-6be6-4ff9-8098-f670dbe75ee1'::uuid,'088fa8d5-9ad4-47f7-9b38-047de312fd26'::uuid,'30a27f2f-97b2-4462-a145-a16dd35c864a'::uuid,1,'930ed5d8-ffcd-4b3b-bb5f-0c1775175108'::uuid,'088fa8d5-9ad4-47f7-9b38-047de312fd26'::uuid,'usp-turismo','CRP0464','https://revistas.usp.br/rta/pt_BR/article/view/63854'),
      ('90984ea7-681d-4a27-b64b-f8a8c7fe1de4'::uuid,'088fa8d5-9ad4-47f7-9b38-047de312fd26'::uuid,'a250e190-441f-46cc-b749-ddea61c5a290'::uuid,2,'930ed5d8-ffcd-4b3b-bb5f-0c1775175108'::uuid,'088fa8d5-9ad4-47f7-9b38-047de312fd26'::uuid,'usp-turismo','CRP0464','https://www.gov.br/secom/pt-br/acesso-a-informacao/comunicabr/mapa-do-turismo-brasileiro'),
      ('3c2b1188-1378-457c-bc9c-1d707ab8f9d5'::uuid,'088fa8d5-9ad4-47f7-9b38-047de312fd26'::uuid,'a9e8d78f-f178-4ef3-9337-58af45b44daa'::uuid,3,'930ed5d8-ffcd-4b3b-bb5f-0c1775175108'::uuid,'088fa8d5-9ad4-47f7-9b38-047de312fd26'::uuid,'usp-turismo','CRP0464','https://www.gov.br/turismo/pt-br/centrais-de-conteudo-/publicacoes/inventario-da-oferta-turistica')
    ) v(edge_id,parent_id,child_id,pos,unit_object,module_id,course_slug,unit_code,source_url)
    join facodi.curricular_units u on u.learning_object_id=v.unit_object and u.code=v.unit_code
    join facodi.courses c on c.id=u.course_id and c.slug=v.course_slug
    join facodi.learning_objects root on root.id=v.unit_object
    join facodi.learning_objects m on m.id=v.module_id
    join facodi.learning_objects child on child.id=v.child_id
    where v.edge_id=learning_object_relations.id
      and v.parent_id=learning_object_relations.parent_object_id
      and v.child_id=learning_object_relations.child_object_id
      and v.pos=learning_object_relations.position
      and c.published and c.status='active' and u.published and u.status='active'
      and root.object_type='curricular_unit' and root.published and root.status in ('active','published')
      and m.object_type='module' and m.published and m.status='active'
      and m.metadata->'autonomous_reference_release'->>'batch'='owner_reference_sequence_pilot_20261229'
      and child.published and child.status in ('active','published')
      and ((v.source_url is null and child.id=m.id)
        or (child.object_type='external_resource' and child.source_url=v.source_url))
  ) else false end
);

do $release$
declare n integer;
begin
  update facodi.learning_objects set status='active',published=true,
    metadata=metadata||jsonb_build_object('autonomous_reference_release',jsonb_build_object(
      'batch','owner_reference_sequence_pilot_20261229','authorization','owner_request_20261229',
      'mode','automated_reference_only','independent_review_completed',false,'faculty_reviewed',false,
      'coverage_claim','partial_only','source_material_copied',false))
  where id in ('f38301d5-8991-4219-b49e-1a34e314c7c2'::uuid, '088fa8d5-9ad4-47f7-9b38-047de312fd26'::uuid) and status='draft' and not published;
  get diagnostics n=row_count;
  if n<>2 then raise exception 'Expected 2 modules, got %',n; end if;
  update facodi.learning_object_relations set metadata=metadata||jsonb_build_object(
    'autonomous_reference_release',jsonb_build_object('batch','owner_reference_sequence_pilot_20261229',
    'mode','automated_reference_only','independent_review_completed',false))
  where id in ('cc728a8b-0ab2-4ea9-9853-ab8fa95b3546'::uuid, '2161f7b5-4b1e-4e65-872d-b303edb49a35'::uuid, '3dd6c544-7002-4da2-9d8f-f7ac60a07deb'::uuid, 'f67ef9ea-3f68-4c27-bb6e-3081816b2465'::uuid, '0ec4548c-6be6-4ff9-8098-f670dbe75ee1'::uuid, '90984ea7-681d-4a27-b64b-f8a8c7fe1de4'::uuid, '3c2b1188-1378-457c-bc9c-1d707ab8f9d5'::uuid) and relation_type='contains';
  get diagnostics n=row_count;
  if n<>7 then raise exception 'Expected 7 links, got %',n; end if;
end $release$;

-- Validate the exact public graph under the real anonymous role before committing.
set local role anon;
do $verify$
begin
  if (select count(*) from facodi.learning_objects where id in ('f38301d5-8991-4219-b49e-1a34e314c7c2'::uuid, '088fa8d5-9ad4-47f7-9b38-047de312fd26'::uuid))<>2
    or (select count(*) from facodi.learning_object_relations where id in ('cc728a8b-0ab2-4ea9-9853-ab8fa95b3546'::uuid, '2161f7b5-4b1e-4e65-872d-b303edb49a35'::uuid, '3dd6c544-7002-4da2-9d8f-f7ac60a07deb'::uuid, 'f67ef9ea-3f68-4c27-bb6e-3081816b2465'::uuid, '0ec4548c-6be6-4ff9-8098-f670dbe75ee1'::uuid, '90984ea7-681d-4a27-b64b-f8a8c7fe1de4'::uuid, '3c2b1188-1378-457c-bc9c-1d707ab8f9d5'::uuid))<>7 then
    raise exception 'Anonymous release graph incomplete';
  end if;
  if (select count(*) from facodi.learning_object_relations where metadata->'autonomous_reference_release'->>'batch'='owner_reference_sequence_pilot_20261229')<>7 then
    raise exception 'Unexpected anonymous pilot scope';
  end if;
end $verify$;
reset role;

-- Safe rehearsal default: rollback. Replace with COMMIT only in reviewed rollout,
-- after isolated role-denial tests, API/UI verification and rollback rehearsal.
rollback;
