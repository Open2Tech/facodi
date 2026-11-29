set local lock_timeout = '2s';
create index if not exists facodi_generated_structures_reviewed_by_idx on facodi.generated_structures (reviewed_by);
create index if not exists facodi_playlists_course_unit_idx on facodi.playlists (course_id, curricular_unit_id);
create index if not exists facodi_unit_videos_created_by_idx on facodi.unit_videos (created_by);
create index if not exists facodi_video_progress_unit_video_idx on facodi.video_progress (unit_video_id);
create index if not exists facodi_curricular_units_object_text_idx on facodi.curricular_units ((learning_object_id::text));
create index if not exists facodi_relations_approved_donor_text_idx on facodi.learning_object_relations ((parent_object_id::text), child_object_id) where relation_type = 'contains' and metadata->>'review_status' = 'approved';
