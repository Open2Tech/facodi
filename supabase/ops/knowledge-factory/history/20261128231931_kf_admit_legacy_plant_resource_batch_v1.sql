do $batch$
declare v record; u record; resp extensions.http_response; info jsonb; evidence jsonb; candidate jsonb; oid uuid; yid uuid; src uuid; cr uuid; items jsonb:='[]'::jsonb; candidates jsonb:='[]'::jsonb; receipt_payload jsonb; c int:=0; batch text:='facodi-kf-legacy-plant-20261128';
begin
perform pg_advisory_xact_lock(391726,38);
if exists(select 1 from facodi.kf_bridge_receipts br where br.source_task_id=130 and br.payload->>'contract' in ('resource_source_evidence.v1','resource_curation_candidate.v1')) then raise exception 'Receipt already exists';end if;
select cu.id,cu.course_id,cu.code,cu.summary into strict u from facodi.curricular_units cu join facodi.courses co on co.id=cu.course_id where cu.id='e954804f-c659-ad32-306d-ae321ac5b75c' and cu.published and cu.status='active' and co.published and co.status='active' and co.slug='bioquimica' and cu.code='15301094' and cu.summary ilike '%cultura de células e tecidos vegetais%';
for v in select * from (values ('pKRMl-DtvWw','Aula 01 - Cultura de tecidos vegetais','Sidney Praxedes','https://www.youtube.com/@sidneypraxedes'),('VJAavB3jbK4','Cultura de tecidos: Biotecnologia na Fitossanidade e Propagação de Plantas','Produção Vegetal UFVJM','https://www.youtube.com/@producaovegetalufvjm8563')) x(vid,title,author,author_url) loop
 if not exists(select 1 from public.videos pv join facodi.unit_videos uv on uv.video_id=pv.id where pv.youtube_id=v.vid and pv.title=v.title and uv.curricular_unit_id=u.id) or exists(select 1 from facodi.learning_objects o where o.source_id=v.vid or o.source_url='https://www.youtube.com/watch?v='||v.vid) or exists(select 1 from facodi.youtube_videos y where y.youtube_video_id=v.vid) then raise exception 'Legacy identity changed or conflict: %',v.vid;end if;
 perform extensions.http_set_curlopt('CURLOPT_TIMEOUT_MS','3000');
 select * into resp from extensions.http_get('https://www.youtube.com/oembed?format=json&url=https%3A%2F%2Fwww.youtube.com%2Fwatch%3Fv%3D'||v.vid);
 perform extensions.http_reset_curlopt();
 if resp.status<>200 or length(resp.content)>30000 then raise exception 'Source not verified: %',v.vid;end if;
 info:=resp.content::jsonb;
 if info->>'type' is distinct from 'video' or info->>'title' is distinct from v.title or info->>'author_name' is distinct from v.author or info->>'author_url' is distinct from v.author_url then raise exception 'Source metadata mismatch: %',v.vid;end if;
 evidence:=jsonb_build_object('scope','public_oembed_metadata_only','title',info->>'title','author',info->>'author_name','author_url',info->>'author_url','status',resp.status,'provider','YouTube','checked_at',clock_timestamp(),'title_match',true,'content_reviewed',false,'license_verified',false);
 candidate:=jsonb_build_object('basis','Título e autor confirmados por oEmbed; resumo curricular armazenado inclui cultura de células e tecidos vegetais. Correspondência complementar candidata, não revisão integral.','scope','supplementary_topic_match','topic','Cultura de tecidos vegetais','unit_id',u.id,'unit_code',u.code,'course_slug','bioquimica','review_status','pending','coverage_claim','partial_only','current_syllabus_verified',false,'created_at',now());
 insert into facodi.learning_objects(object_type,title,slug,description,language,status,published,source_type,source_id,source_url,keywords,metadata)
 values('video',v.title,'kf-legacy-plant-'||lower(v.vid),'Referência candidata de recuperação legada; metadados públicos verificados, revisão audiovisual e editorial pendentes.','pt','draft',false,'youtube',v.vid,'https://www.youtube.com/watch?v='||v.vid,array['biotecnologia vegetal','cultura de tecidos'],jsonb_build_object('editorial_batch',batch,'editorial_state','awaiting_curricular_review','migration_origin','legacy_unit_videos','kf_source_evidence_v1',evidence,'kf_curricular_candidate_v1',candidate,'publication_scope','original_youtube_reference','publication_basis','public_source_verified','full_content_reviewed',false)) returning id into oid;
 insert into facodi.youtube_videos(learning_object_id,youtube_video_id,canonical_url,title,description,channel_title,language,status,metadata)
 values(oid,v.vid,'https://www.youtube.com/watch?v='||v.vid,v.title,'',v.author,'pt','pending',jsonb_build_object('kf_task_id',130,'source_evidence',evidence,'content_reviewed',false,'license_verified',false,'migration_origin','legacy_unit_videos')) returning id into yid;
 items:=items||jsonb_build_array(jsonb_build_object('object_id',oid,'video_id',v.vid,'title',v.title,'source_url','https://www.youtube.com/watch?v='||v.vid,'language','pt','source_evidence',evidence));
 candidates:=candidates||jsonb_build_array(jsonb_build_object('object_id',oid,'video_id',v.vid,'candidate',candidate));
 c:=c+1;
end loop;
if c<>2 then raise exception 'Unexpected batch cardinality';end if;
receipt_payload:=jsonb_build_object('contract','resource_source_evidence.v1','source','supabase_oembed_verified','items',items,'editorial_decision','pending','gates',jsonb_build_array('source_identity','minimum_metadata'),'license_verified',false,'content_reviewed',false);
insert into facodi.kf_bridge_receipts(source_task_id,event_key,status,payload) values(130,'supabase:facodi:legacy-plant-source-v1:130','received',receipt_payload) returning id into src;
insert into facodi.kf_mrp_evidence_manifest(receipt_id,task_id,recipe_code,product_code,expected_qty,evidence_hash) values(src,130,'KF-BOM-RESOURCE','KF-RESOURCE',2,encode(sha256(convert_to(receipt_payload::text,'UTF8')),'hex'));
insert into facodi.kf_bridge_receipts(source_task_id,event_key,status,payload) values(130,'supabase:facodi:legacy-plant-candidates-v1:130','received',jsonb_build_object('contract','resource_curation_candidate.v1','source_receipt_id',src,'editorial_batch',batch,'av_review_enabled',true,'items',candidates,'editorial_decision','pending','public_associations_created',false)) returning id into cr;
insert into facodi.video_classifications(video_id,course_id,curricular_unit_id,status,needs_review,justification,evidence,metadata)
select y.id,u.course_id,u.id,'needs_review',true,'Título e resumo curricular sustentam avaliação complementar; sem aprovação.',jsonb_build_array(x->'candidate'),jsonb_build_object('contract','resource_curation_candidate.v1','source_receipt_id',cr,'confidence_unscored',true,'publication_authorized',false)
from jsonb_array_elements(candidates) x join facodi.youtube_videos y on y.learning_object_id::text=x->>'object_id';
if not exists(select 1 from jsonb_array_elements(facodi.kf_mrp_source_evidence_v1()) x where x->>'task_id'='130' and x->>'count'='2') then raise exception 'Manifest projection failed';end if;
if (select count(*) from facodi.learning_objects o where o.metadata->>'editorial_batch'=batch and facodi.kf_private_av_candidate_admitted_v1(o.id,o.source_id,o.metadata))<>2 then raise exception 'AV admission failed';end if;
end $batch$;
