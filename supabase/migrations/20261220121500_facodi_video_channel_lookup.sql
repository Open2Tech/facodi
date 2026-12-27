-- RLS prevents pushing the non-leakproof JSON extraction into the index scan.
ALTER TABLE facodi.learning_objects
  ADD COLUMN video_channel_name text GENERATED ALWAYS AS (
    CASE WHEN object_type = 'video' THEN metadata->>'channel_name' END
  ) STORED;

CREATE INDEX facodi_learning_object_channel_order_idx
  ON facodi.learning_objects (video_channel_name, title, id)
  WHERE video_channel_name IS NOT NULL;
