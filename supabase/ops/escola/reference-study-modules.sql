-- FACODI Escola: correct the two reference-only draft paths to the existing module type.
-- Preserve IDs, slugs, ordered links and draft state. No publication or progress writes.
DO $round$
DECLARE x record; obj record; f record; n bigint;
BEGIN
 PERFORM pg_advisory_xact_lock(hashtext('facodi_escola_pt_br_v1_pass7'));
 FOR x IN SELECT * FROM (VALUES
 ('facodi-escola-desenho10-linha-forma',2,'Desenha um objeto simples com uma linha contínua; repete o desenho e explora o espaço entre a figura e o fundo.','Dois esboços e uma breve reflexão sobre o espaço negativo.','Identifica contornos e distingue figura e fundo; compara os dois esboços sem exigir perfeição técnica.'),
 ('facodi-escola-economia10-agentes-consumo',3,'Imagina uma família, uma empresa e o Estado numa pequena economia. Descreve uma compra fictícia e representa o percurso de um produto do produtor ao consumidor.','Esquema de agentes económicos e breve descrição da distribuição.','Distingue agentes e etapas; separa necessidades de escolhas de consumo. Usa exemplos fictícios, sem dados financeiros pessoais.')
 ) v(slug,expected_items,activity,deliverable,criteria) LOOP
  SELECT * INTO STRICT obj FROM facodi.learning_objects WHERE slug=x.slug AND metadata->>'batch'='facodi_escola_pt_br_v1' AND metadata->>'pass'='6' AND status='draft' AND NOT published FOR UPDATE;
  IF obj.object_type NOT IN ('playlist','module') THEN RAISE EXCEPTION 'Unexpected type %',obj.slug; END IF;
  IF obj.object_type='module' AND obj.metadata->>'school_module_revision' IS DISTINCT FROM '1' THEN RAISE EXCEPTION 'Unexpected existing module %',obj.slug; END IF;
  IF (SELECT count(*) FROM facodi.learning_object_relations WHERE child_object_id=obj.id)<>1 OR NOT EXISTS(SELECT 1 FROM facodi.learning_object_relations r JOIN facodi.curricular_units u ON u.learning_object_id=r.parent_object_id WHERE r.child_object_id=obj.id AND r.relation_type='contains' AND u.status='draft' AND NOT u.published AND u.metadata->>'batch'='facodi_escola_pt_br_v1') THEN RAISE EXCEPTION 'Parent changed %',obj.slug; END IF;
  IF (SELECT count(*) FROM facodi.learning_object_relations WHERE parent_object_id=obj.id)<>x.expected_items OR (SELECT count(*) FROM facodi.learning_object_relations r JOIN facodi.learning_objects child ON child.id=r.child_object_id WHERE r.parent_object_id=obj.id AND r.relation_type='contains' AND child.object_type='external_resource' AND child.metadata->>'provider'='RTP' AND r.position BETWEEN 1 AND x.expected_items)<>x.expected_items OR (SELECT count(DISTINCT position) FROM facodi.learning_object_relations WHERE parent_object_id=obj.id)<>x.expected_items THEN RAISE EXCEPTION 'Content changed %',obj.slug; END IF;
  -- Verify all single-column foreign-key dependents other than the preserved graph edges.
  FOR f IN SELECT c.conrelid::regclass AS tbl,a.attname AS col FROM pg_constraint c JOIN pg_attribute a ON a.attrelid=c.conrelid AND a.attnum=c.conkey[1] WHERE c.confrelid='facodi.learning_objects'::regclass AND c.contype='f' AND cardinality(c.conkey)=1 AND c.conrelid<>'facodi.learning_object_relations'::regclass LOOP
    EXECUTE format('SELECT count(*) FROM %s WHERE %I=$1',f.tbl,f.col) INTO n USING obj.id;
    IF n<>0 THEN RAISE EXCEPTION 'Dependent record in % for %',f.tbl,obj.slug; END IF;
  END LOOP;
  IF EXISTS(SELECT 1 FROM facodi.kf_odoo_mirror_objects_v1 WHERE id=obj.id) THEN RAISE EXCEPTION 'Unexpected public mirror %',obj.slug; END IF;
  IF obj.object_type='playlist' THEN
   UPDATE facodi.learning_objects SET object_type='module',metadata=(metadata-'playlist_type'-'playlist_owner'-'video_count')||jsonb_build_object('school_module_revision','1','previous_object_type','playlist','activity_prompt',x.activity,'suggested_deliverable',x.deliverable,'self_review_criteria',x.criteria,'formal_assessment',false,'no_certification_or_grade',true,'no_real_personal_data_required',true,'teacher_approved',false,'review_status','metadata_curated_pending_pedagogical_review') WHERE id=obj.id;
  END IF;
 END LOOP;
END $round$;