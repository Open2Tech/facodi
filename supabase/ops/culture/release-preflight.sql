-- Read-only preflight: does not approve or publish anything.
select o.slug,o.title,o.status as object_status,o.published,o.source_type,
       y.status as video_status,
       case when y.youtube_video_id=o.source_id and y.canonical_url=o.source_url
              and o.source_id ~ '^[A-Za-z0-9_-]{11}$'
              and o.source_url='https://www.youtube.com/watch?v='||o.source_id then true else false end as identity_matches,
       coalesce(y.metadata->>'metadata_verified_from_youtube_oembed','false')='true' as provider_metadata_observed,
       exists(select 1 from facodi.external_sources s where s.learning_object_id=o.id and s.metadata->>'culture_batch'='culture-pilot-v1' and s.metadata#>>'{rights_observation,scope}'='publisher_project_license') as publisher_license_documented,
       (select count(*) from facodi.youtube_videos v where v.learning_object_id=o.id) as canonical_count,
       (select count(*) from facodi.external_sources s where s.learning_object_id=o.id and s.metadata->>'culture_batch'='culture-pilot-v1') as provenance_count,
       -- Diagnostic only: this is not an independent review or a path release grant.
       exists(
         select 1 from facodi.external_sources s
         cross join lateral (select case o.metadata->>'culture_release_contract'
           when 'owner_authorized_reference_v1' then s.metadata->'culture_owner_authorization_v1'
           when 'reviewed_video_v1' then s.metadata->'culture_release_receipt_v1'
         end as receipt) d
         where s.learning_object_id=o.id and s.metadata->>'culture_batch'='culture-pilot-v1'
           and ((o.source_type='tube' and s.metadata->>'origin'='tube-o2')
             or (o.source_type='youtube' and s.metadata->>'origin'='public_web_editorial_curation'))
           and o.metadata->>'publication_scope' = 'original_youtube_reference'
           and o.published and o.status='active' and y.status='published'
           and y.youtube_video_id=o.source_id and y.canonical_url=o.source_url
           and o.source_id ~ '^[A-Za-z0-9_-]{11}$'
           and o.source_url='https://www.youtube.com/watch?v='||o.source_id
           and d.receipt->>'decision'='publish_original_reference'
           and d.receipt->>'object_id'=o.id::text and d.receipt->>'video_id'=y.id::text
           and d.receipt->>'youtube_id'=o.source_id
           and nullif(d.receipt->>'id','') is not null
           and not s.metadata?'culture_withdrawal_receipt_v1'
           and (select count(*) from facodi.youtube_videos v where v.learning_object_id=o.id)=1
           and (select count(*) from facodi.external_sources x where x.learning_object_id=o.id and x.metadata->>'culture_batch'='culture-pilot-v1')=1
       ) as original_reference_receipt_matches,
       (select count(*) from facodi.learning_object_relations r where r.child_object_id=o.id and r.metadata->>'batch'='culture-paths-pilot-v1' and r.metadata->>'review_status'='pending') as pending_path_memberships
from facodi.learning_objects o left join facodi.youtube_videos y on y.learning_object_id=o.id
where o.source_type in ('tube','youtube') and o.object_type='video' and o.metadata#>>'{culture,batch}'='culture-pilot-v1'
order by o.title;

select p.slug,p.status,p.published,count(r.id) as members,
       count(r.id) filter(where v.source_type='youtube') as native_youtube_members,
       count(r.id) filter(where not v.published or v.status<>'active' or y.status is distinct from 'published') as unpublished_members,
       count(r.id) filter(where r.metadata->>'review_status'='approved' and r.metadata->>'review_scope'='title_and_channel_only' and v.published and v.status='active' and y.status='published') as native_eligible_members
from facodi.learning_objects p
left join facodi.learning_object_relations r on r.parent_object_id=p.id and r.relation_type='contains'
left join facodi.learning_objects v on v.id=r.child_object_id
left join facodi.youtube_videos y on y.learning_object_id=v.id and y.youtube_video_id=v.source_id
where p.object_type='playlist' and p.metadata->>'batch'='culture-paths-pilot-v1'
group by p.id order by p.slug;
