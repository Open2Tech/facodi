-- FACODI Control Center: keep published unit visibility consistent with the parent course.
-- Preserve view signature, ownership and existing read-only grants.
SET LOCAL lock_timeout = '3s';

-- On a fresh database the optional Control Center installer has not run yet.
-- A new schema/view receives no Control Center grants; the installer owns provisioning.
CREATE SCHEMA IF NOT EXISTS facodi_control_center;

CREATE OR REPLACE VIEW facodi_control_center.cc_units WITH (security_barrier) AS
SELECT u.id, u.course_id, u.learning_object_id, u.code, u.slug, u.title, u.metadata, u.updated_at
FROM facodi.curricular_units u
JOIN facodi.courses c ON c.id = u.course_id AND c.published AND c.status = 'active'
WHERE u.published AND u.status = 'active';
