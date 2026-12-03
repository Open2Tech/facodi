import { z } from 'zod';

const count = z.number().int().nonnegative();
// PostgreSQL UUIDs can be deterministically derived without RFC version/variant bits.
const databaseUuid = z.string().regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i);
const outcomeEvidence = z.object({ official: count, teacher_validated: count, editorial_proposal: count, unclassified: count });
const historyRow = z.object({ observation_day: z.string(), observed_at: z.string(), courses: count, units: count, covered: count, with_playlist: count });
const candidateExample = z.object({material_id:z.string(), title:z.string(), object_type:z.string(), basis:z.enum(['objective_exact','topic_exact','title_phrase'])});
export const alignmentDetailSchema = z.object({method:z.literal('lexical_candidate_v1'),matched:count,total:count,pairs:count,objectives:z.array(z.object({outcome_id:z.string(),statement:z.string(),candidates:count,examples:z.array(candidateExample).max(3)}))});
const alignment = alignmentDetailSchema.partial({objectives:true});
export const alignmentSummarySchema = alignment.omit({objectives:true});
const healthCounts = z.object({total:count,checked:count,unchecked:count,positive:count,review:count,inconclusive:count,other:count,stale:count,latest_evidence:z.string().nullable()});
const resourceHealth = z.object({stale_days:count,types:z.array(healthCounts.extend({object_type:z.enum(['external_resource','video'])}))});
export const oembedSummarySchema=z.object({total:count,in_scope:count,outside_scope:count,available:count,unverified:count,unavailable_response:count,other:count,not_checked:count,review_required:count,overdue:count});
export const oembedObservationSchema=z.object({status:z.enum(['available','unverified','unavailable_response','other','not_checked','outside_scope']),observed_at:z.string().nullable(),review_required:z.boolean()});
export const youtubeReadinessSchema=z.object({outside_scope:count,registry_confirmed:count,uncorroborated:count,native_conflict:count,registry_conflict:count,youtube_candidates:count,tube_candidates:count});
export const youtubeAuditWorkerSchema=z.object({active:z.boolean(),window_hours:count,runs:count,succeeded:count,failed:count,other:count,latest_success:z.string().nullable()});
export const youtubeAuditBacklogSchema=z.object({total:count,never_checked:count,identity_changed:count,due:count,oldest_due_at:z.string().nullable(),observed_last_24h:count,observed_last_7d:count});
export const externalTaskObservationSchema=z.object({task_id:z.number().int().positive(),stage_id:z.number().int().positive(),stage_name:z.string(),active:z.boolean(),recorded_at:z.string(),remote_write_date:z.string()});
export const externalMaintenancePilotSchema=z.object({scope:z.literal('external_reference_review_pilot_v1'),open:count,inactive:count,rows:z.array(z.object({subject_id:databaseUuid,title:z.string(),source_url:z.string(),check_status:z.enum(['requires_review','timeout_inconclusive','source_changed']),checked_at:z.string(),affected_units:count,affected_courses:count,first_seen_at:z.string(),last_seen_at:z.string(),incident_key:z.string().regex(/^[a-f0-9]{64}$/),native_task:externalTaskObservationSchema.nullish()})).max(6)});
const course = z.object({ course_slug: z.string(), course_title: z.string(), institution: z.string(), degree_type: z.string() });
const unit = course.extend({
  unit_id: z.string(), unit_slug: z.string().nullable(), unit_title: z.string(), unit_code: z.string(), language: z.string(),
  materials: count, av: count, editorial: count, structured: count, outcomes: count,
  modality_specific: z.boolean(), measured: z.boolean(), outcome_evidence: outcomeEvidence.nullish(), alignment: alignment.nullish(), resource_health:healthCounts.nullish(),
  video_count: count.nullish(), playlist_count: count.nullish(), module_count: count.nullish(), document_count: count.nullish(), external_resource_count: count.nullish(),
});
export const coverageSchema = z.object({
  contract: z.literal('kf_educational_coverage.v1'), generated_at: z.string(),
  courses: z.array(course), units: z.array(unit), history: z.array(historyRow).optional(), resource_health:resourceHealth.optional(), youtube_oembed:oembedSummarySchema.optional(), youtube_scope_readiness:youtubeReadinessSchema.optional(), youtube_audit_worker:youtubeAuditWorkerSchema.nullish(), youtube_audit_backlog:youtubeAuditBacklogSchema.optional(), external_maintenance_pilot:externalMaintenancePilotSchema.optional(),
  inventory: z.array(z.object({ object_type: z.string(), total: count, published: count, draft: count, no_public_parent: count })),
});
export type CoverageUnit = z.infer<typeof unit>;
export type CoverageSnapshot = z.infer<typeof coverageSchema>;
export const materialTypes = ['video', 'playlist', 'module', 'document', 'external_resource'] as const;
export type MaterialType = typeof materialTypes[number];
export function materialCount(row: CoverageUnit, type: MaterialType) {
  return row.measured ? row[`${type}_count`] ?? null : null;
}
export function summarizeMaterialType(rows: readonly CoverageUnit[], type: MaterialType) {
  let measured = 0, covered = 0, associations = 0;
  for (const row of rows) {
    const n = materialCount(row, type);
    if (n === null) continue;
    measured++;
    if (n > 0) covered++;
    associations += n;
  }
  return { measured, covered, missing: measured - covered, unknown: rows.length - measured, associations };
}
export function summarizeOutcomeEvidence(rows: readonly CoverageUnit[]) {
  const result = { total: 0, measured: 0, unknown: 0, official: 0, teacher_validated: 0, editorial_proposal: 0, unclassified: 0 };
  for (const row of rows) {
    result.total += row.outcomes;
    if (!row.outcome_evidence) { result.unknown += row.outcomes; continue; }
    result.measured += row.outcomes;
    for (const key of ['official','teacher_validated','editorial_proposal','unclassified'] as const) result[key] += row.outcome_evidence[key];
  }
  return result;
}
export function summarizeAlignment(rows: readonly CoverageUnit[]) {
  const result = {total:0,measured:0,matched:0,pairs:0,unknown:0,unitsWithCandidates:0};
  for (const row of rows) {
    result.total += row.outcomes;
    if (!row.alignment) { result.unknown += row.outcomes; continue; }
    result.measured += row.alignment.total;
    result.matched += row.alignment.matched;
    result.pairs += row.alignment.pairs;
    if (row.alignment.matched>0) result.unitsWithCandidates++;
  }
  return {...result,withoutCandidates:result.measured-result.matched};
}
export function summarizeResourceHealth(rows: readonly CoverageUnit[]) {
  const result={measured:0,unknown:0,attention:0,unchecked:0,stale:0};
  for (const row of rows) {
    const h=row.resource_health;
    if (!row.measured || !h) { result.unknown++; continue; }
    result.measured++;
    if (h.review+h.inconclusive+h.other>0) result.attention++;
    if (h.unchecked>0) result.unchecked++;
    if (h.stale>0) result.stale++;
  }
  return result;
}
// Advisory catalog baselines, not confirmed pedagogical modality or release gates.
export const coverageProfiles = ['standard','practice','choice','review'] as const;
export type CoverageProfile = typeof coverageProfiles[number];
export const baselineStates = ['met','below','choice','review','unknown'] as const;
export type BaselineState = typeof baselineStates[number];
// Bounded editorial review of catalogue evidence on 2026-12-03. Not official modality approval.
type ModalityReview = {title:string;profile:'practice'|'review';reason:'engineering'|'simulation'|'research'|'professional'|'investment'|'seminar';planUrl:string};
const modalityReviews: Readonly<Record<string,ModalityReview>> = {
  "engenharia-civil:14491100": {title:"Projeto de Estruturas Regulares",profile:'practice',reason:'engineering',planUrl:'https://www.ualg.pt/curso/1449/plano'},
  "engenharia-eletrotecnica-computadores:15241282": {title:"Projeto de Instalações Elétricas I",profile:'practice',reason:'engineering',planUrl:'https://www.ualg.pt/curso/1524/plano'},
  "engenharia-eletrotecnica-computadores:15241287": {title:"Projeto de Instalações Elétricas II",profile:'practice',reason:'engineering',planUrl:'https://www.ualg.pt/curso/1524/plano'},
  "engenharia-civil:14491101": {title:"Projeto de Reabilitação Urbana",profile:'practice',reason:'engineering',planUrl:'https://www.ualg.pt/curso/1449/plano'},
  "ctesp-contabilidade:18021037": {title:"Projeto de Simulação Empresarial",profile:'practice',reason:'simulation',planUrl:'https://www.ualg.pt/curso/1802/plano'},
  "gestao:14181164": {title:"Projeto de Simulação Empresarial",profile:'practice',reason:'simulation',planUrl:'https://www.ualg.pt/curso/1418/plano'},
  "patrimonio-cultural-arqueologia:16851134": {title:"Seminário de Investigação (área ARQ)",profile:'practice',reason:'research',planUrl:'https://www.ualg.pt/curso/1685/plano'},
  "patrimonio-cultural-arqueologia:16851148": {title:"Seminário de Investigação (área H)",profile:'practice',reason:'research',planUrl:'https://www.ualg.pt/curso/1685/plano'},
  "patrimonio-cultural-arqueologia:16851154": {title:"Seminário de Investigação (área HA)",profile:'practice',reason:'research',planUrl:'https://www.ualg.pt/curso/1685/plano'},
  "ciencias-educacao-formacao:14481011": {title:"Seminário de Projeto – Práticas Profissionais em Educação I",profile:'practice',reason:'professional',planUrl:'https://www.ualg.pt/curso/1448/plano'},
  "ciencias-educacao-formacao:14481016": {title:"Seminário de Projeto – Práticas Profissionais em Educação II",profile:'practice',reason:'professional',planUrl:'https://www.ualg.pt/curso/1448/plano'},
  "ciencias-educacao-formacao:14481022": {title:"Seminário de Projeto – Práticas Profissionais em Educação III",profile:'practice',reason:'professional',planUrl:'https://www.ualg.pt/curso/1448/plano'},
  "ciencias-educacao-formacao:14481125": {title:"Seminário de Projeto – Práticas Profissionais em Educação IV",profile:'practice',reason:'professional',planUrl:'https://www.ualg.pt/curso/1448/plano'},
  "gestao:14181194": {title:"Projeto de Investimento",profile:'review',reason:'investment',planUrl:'https://www.ualg.pt/curso/1418/plano'},
  "ldcom:14541028": {title:"Seminário",profile:'review',reason:'seminar',planUrl:'https://www.ualg.pt/curso/1454/plano'},
  "economia:14401088": {title:"Seminário de Economia Aplicada",profile:'review',reason:'seminar',planUrl:'https://www.ualg.pt/curso/1440/plano'},
};
export function reviewedModality(row: CoverageUnit): ModalityReview | undefined {
  const review=modalityReviews[row.course_slug+':'+row.unit_code];
  return row.measured && row.modality_specific && review?.title===row.unit_title ? review : undefined;
}

// Choice slots have catalogue guidance, not a prescribed syllabus. Exact identity only.
type ChoiceGuidance = {title:string;kind:'faculty'|'annual'|'request'|'lesti';planUrl:string};
const choiceGuidanceRows: Readonly<Record<string,ChoiceGuidance>> = {
  "biologia:140064315": {title:"Opção a Escolher na Escola/Faculdade",kind:'faculty',planUrl:'https://www.ualg.pt/curso/1413/plano'},
  "engenharia-civil:14491104": {title:"Outra (definida anualmente pela UO)",kind:'annual',planUrl:'https://www.ualg.pt/curso/1449/plano'},
  "matematica-aplicada-economia-gestao:140064482": {title:"Opção a Escolher por Requerimento na UALGNET",kind:'request',planUrl:'https://www.ualg.pt/curso/1839/plano'},
  "lesti:19411037": {title:"Opção I UAlg/ISE",kind:'lesti',planUrl:'https://ise.ualg.pt/curso/1941/plano'},
  "lesti:19411038": {title:"Opção II UAlg/ISE",kind:'lesti',planUrl:'https://ise.ualg.pt/curso/1941/plano'},
  "lesti:19411039": {title:"Opção III UAlg/ISE",kind:'lesti',planUrl:'https://ise.ualg.pt/curso/1941/plano'},
  "lesti:19411040": {title:"Opção IV UAlg/ISE",kind:'lesti',planUrl:'https://ise.ualg.pt/curso/1941/plano'},
  "lesti:19411041": {title:"Opção V UAlg/ISE",kind:'lesti',planUrl:'https://ise.ualg.pt/curso/1941/plano'},
  "lesti:19411042": {title:"Opção VI UAlg/ISE",kind:'lesti',planUrl:'https://ise.ualg.pt/curso/1941/plano'},
  "lesti:19411043": {title:"Opção VII UAlg/ISE",kind:'lesti',planUrl:'https://ise.ualg.pt/curso/1941/plano'},
};
export function choiceGuidance(row: CoverageUnit): ChoiceGuidance | undefined {
  const guidance=choiceGuidanceRows[row.course_slug+':'+row.unit_code];
  return row.measured && row.modality_specific && guidance?.title===row.unit_title && coverageProfile(row)==='choice' ? guidance : undefined;
}
export function summarizeChoiceGuidance(rows:readonly CoverageUnit[]) {
  const choices=rows.filter(r=>baselineState(r)==='choice');
  return {total:choices.length,guided:choices.filter(r=>choiceGuidance(r)).length,withMaterials:choices.filter(r=>r.materials>0).length};
}

export function coverageProfile(row: CoverageUnit): CoverageProfile {
  const reviewed=reviewedModality(row);
  if (reviewed) return reviewed.profile;
  const title=row.unit_title.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
  if (/^opcao a escolher(\s|$)/.test(title) || /^opcao [ivx]+ ualg\/ise$/.test(title) || /^outra \(definida anualmente pela uo\)$/.test(title)) return 'choice';
  if (!row.modality_specific || (row.course_slug==='ensino-secundario-portugal' && /\bopcao especifica\b/.test(title))) return 'standard';
  if (/^(estagio|dissertacao|tese)\b/.test(title) || /^proje(c)?to($| [ivx]+$| \(area | e estagio curricular$| na empresa [ivx]+$)/.test(title) || title==='trabalho de projeto') return 'practice';
  return 'review';
}
const standardBaseline=['materials','av','editorial','structured','outcomes'] as const;
const practiceBaseline=['materials','structured','outcomes'] as const;
export function baselineMissing(row: CoverageUnit) {
  const profile=coverageProfile(row);
  if (!row.measured || profile==='choice' || profile==='review') return [];
  return (profile==='standard'?standardBaseline:practiceBaseline).filter(key=>row[key]===0);
}
export function baselineState(row: CoverageUnit): BaselineState {
  if (!row.measured) return 'unknown';
  const profile=coverageProfile(row);
  if (profile==='choice' || profile==='review') return profile;
  return baselineMissing(row).length?'below':'met';
}
export function summarizeBaselines(rows: readonly CoverageUnit[]) {
  const profiles=coverageProfiles.map(profile=>({profile,total:0,met:0,below:0,unassessed:0}));
  const states:Record<BaselineState,number>={met:0,below:0,choice:0,review:0,unknown:0};
  for (const row of rows) {
    const profile=profiles.find(p=>p.profile===coverageProfile(row))!;
    const state=baselineState(row);
    profile.total++;
    states[state]++;
    if (state==='met'||state==='below') profile[state]++;
    else profile.unassessed++;
  }
  return {profiles,states,evaluated:states.met+states.below};
}

export const gapFilters = ['all', 'covered', 'empty', 'av', 'editorial', 'structured', 'outcomes', 'outcome_official', 'outcome_teacher', 'outcome_unclassified', 'alignment_missing', 'alignment_found', 'alignment_unknown', 'health_attention', 'health_unchecked', 'health_stale', 'health_unknown', 'modality', 'unmeasured', 'baseline_met', 'baseline_below', 'baseline_choice', 'baseline_review', 'baseline_unknown', ...materialTypes] as const;
export type GapFilter = typeof gapFilters[number];

export function matchesGap(row: CoverageUnit, filter: GapFilter) {
  if (filter === 'all') return true;
  if (filter === 'baseline_met') return baselineState(row)==='met';
  if (filter === 'baseline_below') return baselineState(row)==='below';
  if (filter === 'baseline_choice') return baselineState(row)==='choice';
  if (filter === 'baseline_review') return baselineState(row)==='review';
  if (filter === 'baseline_unknown') return baselineState(row)==='unknown';
  if (filter === 'unmeasured') return !row.measured;
  if (filter === 'outcomes') return row.outcomes === 0;
  if (filter === 'outcome_official') return !!row.outcome_evidence && row.outcomes > row.outcome_evidence.official;
  if (filter === 'outcome_teacher') return !!row.outcome_evidence && row.outcomes > row.outcome_evidence.teacher_validated;
  if (filter === 'outcome_unclassified') return (row.outcome_evidence?.unclassified ?? 0) > 0;
  if (filter === 'alignment_missing') return !!row.alignment && row.alignment.total > row.alignment.matched;
  if (filter === 'alignment_found') return (row.alignment?.matched ?? 0)>0;
  if (filter === 'alignment_unknown') return row.outcomes>0 && !row.alignment;
  if (filter === 'health_unknown') return !row.measured || !row.resource_health;
  if (filter === 'health_attention') return !!row.measured && !!row.resource_health && row.resource_health.review+row.resource_health.inconclusive+row.resource_health.other>0;
  if (filter === 'health_unchecked') return !!row.measured && (row.resource_health?.unchecked ?? 0)>0;
  if (filter === 'health_stale') return !!row.measured && (row.resource_health?.stale ?? 0)>0;
  if (filter === 'modality') return row.modality_specific;
  if (!row.measured) return false;
  switch (filter) {
    case 'covered': return row.materials > 0;
    case 'empty': return row.materials === 0;
    case 'av': case 'editorial': case 'structured': return row[filter] === 0;
    default: return materialCount(row, filter) === 0;
  }
}
export function summarizeCoverage(rows: readonly CoverageUnit[]) {
  const measured = rows.filter(row => row.measured);
  const covered = measured.filter(row => row.materials > 0).length;
  return {
    total: rows.length, measured: measured.length, covered,
    empty: measured.length - covered, unmeasured: rows.length - measured.length,
    av: measured.filter(row => row.av > 0).length,
    editorial: measured.filter(row => row.editorial > 0).length,
    structured: measured.filter(row => row.structured > 0).length,
    outcomes: rows.filter(row => row.outcomes > 0).length,
    modality: rows.filter(row => row.modality_specific).length,
  };
}
export function priority(row: CoverageUnit) {
  if (!row.measured) return 0;
  if (row.materials === 0 && !row.modality_specific) return 1;
  if (row.modality_specific && row.structured === 0) return 2;
  if (row.materials === 0 || (!row.modality_specific && (row.av === 0 || row.editorial === 0)) || row.structured === 0) return 3;
  if (row.outcomes === 0) return 4;
  return 5;
}

export const maintenanceStatuses=['all','attention','unchecked','stale'] as const;
export const maintenanceTypes=['all','video','external_resource'] as const;
export type MaintenanceStatus=typeof maintenanceStatuses[number];
export type MaintenanceType=typeof maintenanceTypes[number];
export type MaintenanceFilters={course:string;institution:string;status:MaintenanceStatus;type:MaintenanceType;page:number};
export const maintenancePageSize=20;
export const maintenanceSchema=z.object({
  contract:z.literal('kf_resource_maintenance.v1'),total:count,rows:z.array(z.object({
    id:databaseUuid,object_type:z.enum(['video','external_resource']),title:z.string(),
    source_url:z.string().nullable(),checked_at:z.string().nullable(),youtube_oembed:oembedObservationSchema.nullish(),
    health_status:z.enum(['unchecked','positive','review','inconclusive','other']),
    priority:z.number().int().min(0).max(2),unit_count:count,course_count:count,
    examples:z.array(z.object({unit_id:databaseUuid,unit_title:z.string(),course_slug:z.string(),unit_code:z.string().nullable()})).max(5)
  })).max(50)
});
export function safeMaintenanceUrl(value:string|null) {
  if (!value) return null;
  try {const url=new URL(value);return (url.protocol==='https:'||url.protocol==='http:')&&!url.username&&!url.password?url.href:null;} catch {return null;}
}

/** Navigate to the measured unit when its catalogue slug is available; otherwise preserve course navigation. */
export function coverageUnitPath(courseSlug:string, unitSlug?:string|null) {
  const coursePath='/courses/'+encodeURIComponent(courseSlug);
  return unitSlug ? coursePath+'/units/'+encodeURIComponent(unitSlug) : coursePath;
}
