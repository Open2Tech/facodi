-- Synthetic read-only fixture; no persisted data.
-- Expected: cohort 1 => 10, 2.00, true; cohort 2 => 1, NULL, false.
with assessments as (
 select 1 as cohort_id,n as participant_id,phase,
   array_fill(case when phase='entry' then 2 else 4 end,array[8])::smallint[] as scores
 from generate_series(1,10) n cross join (values ('entry'),('exit')) p(phase)
 union all select 1,11,'entry',array[2,2,2,2,2,2,2,2]::smallint[]
 union all select 1,11,'exit',array[4,4,4,4,4,4,4,null]::smallint[]
 union all select 1,12,'entry',array_fill(3::smallint,array[8])
 union all select 2,1,'entry',array_fill(3::smallint,array[8])
 union all select 2,1,'exit',array_fill(4::smallint,array[8])
), paired as (
 select a.cohort_id,a.participant_id,
   (select avg(b.scores[i]-a.scores[i]) from generate_series(1,8) i) gain
 from assessments a join assessments b using(cohort_id,participant_id)
 where a.phase='entry' and b.phase='exit'
   and array_position(a.scores,null) is null
   and array_position(b.scores,null) is null
)
select cohort_id,count(*) as complete_pairs,
 case when count(*) >= 10 then round(avg(gain),2) end as candidate_mean_gain,
 count(*) >= 10 as meets_minimum
from paired group by cohort_id order by cohort_id;
