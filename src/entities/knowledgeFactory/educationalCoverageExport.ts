import { baselineMissing, baselineState, coverageProfile, materialCount, materialTypes, priority, type CoverageUnit, type GapFilter } from './educationalCoverage';

type CsvCell = string | number | boolean | null | undefined;
export const coverageCsvColumns = [
  'snapshot_at_utc','filter','institution','course_slug','course_title','degree_type','unit_id','unit_code','unit_slug','unit_title','language',
  'measured','materials','av','editorial','structured','outcomes',...materialTypes.map(type=>type+'_count'),
  'official_outcomes','teacher_validated_outcomes','editorial_proposals','unclassified_outcomes',
  'alignment_method','alignment_matched','alignment_total','alignment_pairs',
  'resource_total','resource_checked','resource_unchecked','resource_attention','resource_stale','resource_latest_evidence',
  'advisory_profile','advisory_baseline_state','advisory_missing_criteria','priority_code',
] as const;

/** Neutralize spreadsheet formula prefixes, including leading control/space characters, then quote RFC 4180 fields. */
export function coverageCsvCell(value: CsvCell): string {
  let raw=value==null?'':String(value);
  if (typeof value==='string') {
    // Ignore leading whitespace and ASCII controls when detecting formula prefixes.
    // The exported text itself is preserved, including legitimate line breaks.
    let first=0;
    while (first<raw.length && (/\s/u.test(raw[first]) || raw.charCodeAt(first)<=31 || raw.charCodeAt(first)===127)) first++;
    if (/^[=+\-@＝＋－＠]/u.test(raw.slice(first)) || /^[\t\r\n]/.test(raw)) raw="'"+raw;
  }
  return '"'+raw.replace(/"/g,'""')+'"';
}

export function buildCoverageCsv(rows: readonly CoverageUnit[], snapshotAt: string, filter: GapFilter): string {
  const values=rows.map(u=>{
    const measured=u.measured;
    const h=measured?u.resource_health:null;
    const e=u.outcome_evidence;
    const a=measured?u.alignment:null;
    return [
      snapshotAt,filter,u.institution,u.course_slug,u.course_title,u.degree_type,u.unit_id,u.unit_code,u.unit_slug,u.unit_title,u.language,
      measured,measured?u.materials:null,measured?u.av:null,measured?u.editorial:null,measured?u.structured:null,u.outcomes,
      ...materialTypes.map(type=>materialCount(u,type)),
      e?.official,e?.teacher_validated,e?.editorial_proposal,e?.unclassified,
      a?.method,a?.matched,a?.total,a?.pairs,
      h?.total,h?.checked,h?.unchecked,h?h.review+h.inconclusive+h.other:null,h?.stale,h?.latest_evidence,
      coverageProfile(u),baselineState(u),baselineMissing(u).join('|'),priority(u),
    ];
  });
  return '\uFEFF'+[coverageCsvColumns,...values].map(line=>line.map(coverageCsvCell).join(',')).join('\r\n')+'\r\n';
}

export function downloadCoverageCsv(rows: readonly CoverageUnit[], snapshotAt: string, filter: GapFilter): void {
  if (!rows.length) return;
  const blob=new Blob([buildCoverageCsv(rows,snapshotAt,filter)],{type:'text/csv;charset=utf-8'});
  const url=URL.createObjectURL(blob);
  const a=document.createElement('a');
  const date=/^\d{4}-\d{2}-\d{2}/.exec(snapshotAt)?.[0]??'snapshot';
  a.href=url;
  a.download='facodi-coverage-'+date+'.csv';
  document.body.appendChild(a);
  try { a.click(); } finally { a.remove(); window.setTimeout(()=>URL.revokeObjectURL(url),1000); }
}
