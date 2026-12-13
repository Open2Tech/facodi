-- Manual post-release maintenance for the culture pilot only.
-- Exact mappings from existing catalogue labels; not a new factual verification.
-- No changes to source identity, original country label, receipts or release state.
-- Do not infer the nationality of an animation from its studio location.
begin;
with mapping(label,codes) as (values
 ('Angola','["AO"]'::jsonb), ('Argentina e Uruguai','["AR","UY"]'),
 ('BR','["BR"]'), ('Brasil','["BR"]'), ('Cabo Verde','["CV"]'),
 ('Guiné-Bissau','["GW"]'), ('México','["MX"]'),
 ('Moçambique','["MZ"]'), ('MZ','["MZ"]'), ('Portugal','["PT"]'),
 ('São Tomé e Príncipe','["ST"]'), ('Timor-Leste','["TL"]')
), changed as (
 update facodi.learning_objects o
 set metadata=jsonb_set(o.metadata,'{culture}',(o.metadata->'culture')||
 jsonb_build_object('country_codes',m.codes,
 'country_codes_basis','normalized_existing_catalogue_country_label',
 'country_codes_checked_on',current_date))
 from mapping m
 where o.object_type='video' and o.published and o.status='active'
 and o.source_type in ('tube','youtube')
 and o.metadata#>>'{culture,batch}'='culture-pilot-v1'
 and o.metadata#>>'{culture,version}'='1'
 and o.metadata#>>'{culture,country}'=m.label
 and o.metadata#>'{culture,country_codes}' is null
 and o.metadata#>'{culture,production_base_country_code}' is null
 returning o.id
)
select count(*) normalized from changed;
-- Unknown labels remain unresolved; investigate rather than guessing.
select metadata#>>'{culture,country}' country_label,count(*) remaining
from facodi.learning_objects
where object_type='video' and published and status='active'
and source_type in ('tube','youtube')
and metadata#>>'{culture,batch}'='culture-pilot-v1'
and metadata#>>'{culture,version}'='1'
and metadata#>'{culture,country_codes}' is null
and metadata#>'{culture,production_base_country_code}' is null
group by 1 order by 1;
commit;
