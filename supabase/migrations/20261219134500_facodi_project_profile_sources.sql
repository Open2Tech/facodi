-- The Corvanis source pointed at /partnerships, a page that no longer exists. The founder confirmed the
-- technology collaboration on 2026-12-19; the public statement now lives on /about, like the founder's own.
update facodi.project_profiles
set public_source_url = 'https://facodi.com/about',
    editorial_metadata = editorial_metadata || jsonb_build_object(
      'founder_confirmed_on', '2026-12-19',
      'previous_public_source_url', 'https://facodi.com/partnerships'),
    updated_at = now()
where slug = 'corvanis' and public_source_url = 'https://facodi.com/partnerships';

-- Canonical origin for the community invitations.
update facodi.project_profiles
set website_url = 'https://facodi.com/about', updated_at = now()
where slug in ('learners', 'educators') and website_url = 'https://www.facodi.com/about';
