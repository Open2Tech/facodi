set local lock_timeout='2s';
drop index if exists facodi.course_curriculum_archives_course_idx;
drop index if exists facodi.courses_learning_object_id_idx;
drop index if exists facodi.curricular_units_learning_object_id_idx;
drop index if exists public.idx_courses_code;
drop index if exists public.idx_leads_email;
drop index if exists public.idx_units_code;
