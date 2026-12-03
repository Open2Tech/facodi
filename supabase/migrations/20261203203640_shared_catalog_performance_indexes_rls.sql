SET LOCAL lock_timeout = '2s';
SET LOCAL statement_timeout = '25s';
-- Preserve RLS and all published-content predicates.
CREATE INDEX IF NOT EXISTS facodi_relations_parent_type_id_perf_idx ON facodi.learning_object_relations (parent_object_id, relation_type, id);
CREATE INDEX IF NOT EXISTS facodi_relations_editorial_items_perf_idx ON facodi.learning_object_relations (parent_object_id, position, child_object_id) WHERE relation_type='contains' AND metadata->>'review_status'='approved' AND metadata->>'review_scope'='title_and_channel_only';
CREATE INDEX IF NOT EXISTS facodi_curricular_units_code_object_perf_idx ON facodi.curricular_units (code, learning_object_id);
CREATE INDEX IF NOT EXISTS facodi_editorial_playlist_title_perf_idx ON facodi.learning_objects (title, id) WHERE object_type='playlist' AND published AND status='active' AND metadata->>'playlist_type'='facodi_owned_editorial_sequence' AND nullif(metadata->>'canonical_playlist_slug','') IS NULL;
CREATE INDEX IF NOT EXISTS ai_enrichments_latest_tags_perf_idx ON public.ai_enrichments (video_id, reprocessed_at DESC NULLS LAST, created_at DESC NULLS LAST, id DESC) WHERE semantic_tags IS NOT NULL AND cardinality(semantic_tags)>0;
CREATE INDEX IF NOT EXISTS facodi_odoo20_progress_item_id_perf_idx ON public.facodi_odoo20_progress (item_id);
CREATE INDEX IF NOT EXISTS playlist_editor_requests_reviewed_by_perf_idx ON public.playlist_editor_requests (reviewed_by);
ALTER POLICY playlist_follows_delete_own ON public.playlist_follows USING (user_id = (SELECT auth.uid()));
ALTER POLICY playlist_follows_insert_own ON public.playlist_follows WITH CHECK (user_id = (SELECT auth.uid()) AND EXISTS (SELECT 1 FROM public.playlists p WHERE p.id = playlist_follows.playlist_id AND p.is_public = true));
ALTER POLICY playlist_follows_update_own ON public.playlist_follows USING (user_id = (SELECT auth.uid())) WITH CHECK (user_id = (SELECT auth.uid()));
ANALYZE facodi.learning_object_relations;
ANALYZE facodi.learning_objects;
ANALYZE facodi.curricular_units;
ANALYZE facodi.youtube_videos;
ANALYZE public.ai_enrichments;
ANALYZE public.playlist_follows;
