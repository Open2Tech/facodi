-- Operational email shares the existing private queue and delivery lifecycle.
alter table facodi.email_outbox alter column recipient_user_id drop not null;
alter table facodi.email_outbox
  drop constraint email_outbox_template_name_check,
  drop constraint email_outbox_submission_check,
  add constraint email_outbox_template_name_check check (template_name in (
    'playlist_received', 'playlist_approved', 'playlist_rejected',
    'suggestion_received', 'suggestion_approved', 'suggestion_rejected',
    'kf_curation_access_required')),
  add constraint email_outbox_submission_check check (
    (recipient_user_id is not null and playlist_id is not null and suggestion_id is null and template_name like 'playlist_%')
    or (recipient_user_id is not null and playlist_id is null and suggestion_id is not null and template_name like 'suggestion_%')
    or (recipient_user_id is null and playlist_id is null and suggestion_id is null and template_name = 'kf_curation_access_required'));

create function facodi.enqueue_kf_curation_access_alert()
returns boolean language sql security invoker set search_path = '' as $$
  with queued as (
    insert into facodi.email_outbox(event_key, template_name)
    select 'facodi-kf-curation-access-required-v1', 'kf_curation_access_required'
    where exists (
      select from facodi.kf_bridge_receipts
      where payload->>'contract' = 'curation_association.v1' and status in ('received', 'reviewed')
    ) and not exists (
      select from auth.users where deleted_at is null and raw_app_meta_data->>'role' = 'admin'
    ) and exists (
      select from facodi.suggestion_pipeline_settings
      where id and notification_email_enabled and nullif(btrim(notification_recipient), '') is not null
    )
    on conflict (event_key) do nothing
    returning id
  )
  select exists(select from queued);
$$;
revoke all on function facodi.enqueue_kf_curation_access_alert() from public, anon, authenticated, service_role;
grant execute on function facodi.enqueue_kf_curation_access_alert() to postgres;
