-- The KF editor was removed; retain its historical data without exposing its RPCs.
revoke execute on function
  facodi.kf_dashboard_v1(integer),
  facodi.kf_list_curation_editorial_v1(),
  facodi.kf_record_curation_editorial_v1(uuid, text, text, text, text, text, jsonb, boolean),
  facodi.kf_authorize_curation_editorial_v1(uuid, text, boolean),
  facodi.kf_revoke_curation_editorial_v1(uuid, text)
from authenticated;
