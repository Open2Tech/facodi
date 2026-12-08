-- On demand only. Match the public catalogue scope, without exposing individual records.
with catalog as (
  select id, object_type, tags, keywords, source_url, description
  from facodi.learning_objects
  where published and status in ('active','published')
    and nullif(metadata->>'canonical_playlist_slug','') is null
), coverage as (
  select c.*,
    exists (select 1 from facodi.learning_object_tags t where t.learning_object_id=c.id) linked_tag,
    exists (select 1 from facodi.keywords k where k.learning_object_id=c.id) linked_keyword,
    count(*) over (partition by object_type, nullif(trim(source_url),'')) copies
  from catalog c
)
select object_type, count(*) as objects,
  count(*) filter (where nullif(trim(description),'') is null) as no_description,
  count(*) filter (where coalesce(cardinality(tags),0)=0 and not linked_tag) as no_tags,
  count(*) filter (where coalesce(cardinality(keywords),0)=0 and not linked_keyword) as no_keywords,
  count(*) filter (where coalesce(cardinality(tags),0)=0 and linked_tag) as linked_tags_only,
  count(*) filter (where coalesce(cardinality(keywords),0)=0 and linked_keyword) as linked_keywords_only,
  count(*) filter (where copies>1 and nullif(trim(source_url),'') is not null) as review_same_url
from coverage group by object_type order by objects desc;
