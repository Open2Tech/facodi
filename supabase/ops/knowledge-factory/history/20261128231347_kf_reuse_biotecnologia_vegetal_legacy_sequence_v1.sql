do $batch$ declare n integer; begin
insert into facodi.learning_object_relations(parent_object_id,child_object_id,relation_type,position,created_by_mechanism,metadata)
select tu.learning_object_id,o.id,'contains',coalesce((select max(r.position) from facodi.learning_object_relations r where r.parent_object_id=tu.learning_object_id and r.relation_type='contains'),0)+1,'curricular_content_reuse_v1',
jsonb_build_object('basis','same_institution_code_title','batch','kf_legacy_sequence_reuse_20261128','donor_course',dc.slug,'donor_object_id',du.learning_object_id,'donor_unit_code',du.code,'target_unit_code',tu.code,'reuse_scope','supplementary_catalog_topic_match','reuse_note','Mesmo código, título e instituição. Sequência editorial aprovada no curso de Bioquímica sobre cultura de tecidos e edição genética; introdução parcial, não programa oficial.','full_playback_reviewed',false,'official_uc_material',false)
from facodi.curricular_units tu join facodi.courses tc on tc.id=tu.course_id join facodi.learning_objects tp on tp.id=tu.learning_object_id
join facodi.curricular_units du on du.id='e954804f-c659-ad32-306d-ae321ac5b75c' join facodi.courses dc on dc.id=du.course_id join facodi.learning_objects dp on dp.id=du.learning_object_id
join facodi.learning_object_relations dr on dr.parent_object_id=du.learning_object_id and dr.relation_type='contains' and dr.metadata->>'review_status'='approved' and dr.metadata->>'review_scope'='title_and_channel_only'
join facodi.learning_objects o on o.id=dr.child_object_id
where tu.id='699d1547-ff28-4f44-832b-121a6977933c' and tu.code=du.code and lower(btrim(tu.title))=lower(btrim(du.title)) and tc.institution=dc.institution and nullif(btrim(tc.institution),'') is not null
and tu.published and tu.status='active' and du.published and du.status='active' and tc.published and tc.status='active' and dc.published and dc.status='active' and tp.published and tp.status='active' and dp.published and dp.status='active'
and o.id='dda1bc2b-147a-482a-a8ca-424588c3b906' and o.published and o.status='active' and o.object_type='playlist' and o.metadata->>'playlist_type'='facodi_owned_editorial_sequence'
and (select count(*) from facodi.learning_object_relations m where m.parent_object_id=o.id and m.relation_type='contains')=2
and not exists(select 1 from facodi.learning_object_relations m left join facodi.learning_objects v on v.id=m.child_object_id where m.parent_object_id=o.id and m.relation_type='contains' and not coalesce(v.published and v.status='active' and v.object_type='video' and m.metadata->>'review_status'='approved' and m.metadata->>'review_scope'='title_and_channel_only',false))
and not exists(select 1 from facodi.learning_object_relations r join facodi.learning_objects alias on alias.id=r.child_object_id where r.parent_object_id=tu.learning_object_id and r.relation_type='contains' and (alias.id=o.id or alias.metadata->>'canonical_playlist_slug'=o.slug))
on conflict(parent_object_id,child_object_id,relation_type) do nothing;
get diagnostics n=row_count;if n<>1 then raise exception 'Expected one reuse link, got %',n;end if;
end $batch$;
