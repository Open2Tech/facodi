-- Internal candidate calculation only, not an external reporting contract.
-- Do not run on personal data before governance approval. Counts are not suppressed here.
-- Cohorts without complete pairs are omitted; join to cohort registry for a complete internal report.
with assessments as (
 select cohort_id,participant_id,phase,scores from facodi.impact_assessments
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
