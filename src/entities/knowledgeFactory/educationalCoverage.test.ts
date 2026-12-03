import { describe, expect, it } from 'vitest';
import { matchesGap, priority, summarizeCoverage, summarizeMaterialType, summarizeOutcomeEvidence, summarizeAlignment, summarizeResourceHealth, alignmentDetailSchema, alignmentSummarySchema, type CoverageUnit, maintenanceSchema, safeMaintenanceUrl, oembedSummarySchema, oembedObservationSchema, youtubeReadinessSchema, youtubeAuditWorkerSchema, youtubeAuditBacklogSchema, externalMaintenancePilotSchema, externalTaskObservationSchema, coverageUnitPath, coverageProfile, baselineState, baselineMissing, summarizeBaselines, reviewedModality, choiceGuidance, summarizeChoiceGuidance } from './educationalCoverage';
import { knowledgeFactoryKeys } from './knowledgeFactory.keys';

const row = (changes: Partial<CoverageUnit> = {}): CoverageUnit => ({
  unit_id:'1',unit_slug:'unit',unit_title:'Unit',unit_code:'1',course_slug:'course',course_title:'Course',institution:'School',degree_type:'degree',language:'pt',
  materials:2,av:1,editorial:1,structured:1,outcomes:1,modality_specific:false,measured:true,...changes,
});
describe('educational coverage',()=>{
  it('distinguishes true gaps from unmeasured units',()=>{
    const missing=row({materials:0,av:0,editorial:0,structured:0});
    const unknown=row({materials:0,av:0,editorial:0,structured:0,measured:false});
    expect(summarizeCoverage([row(),missing,unknown])).toMatchObject({total:3,measured:2,covered:1,empty:1,unmeasured:1});
    expect(matchesGap(unknown,'empty')).toBe(false);
    expect(matchesGap(unknown,'unmeasured')).toBe(true);
    expect(matchesGap(missing,'empty')).toBe(true);
  });
  it('prioritizes modality-appropriate structured resources',()=>{
    expect(priority(row({materials:0,modality_specific:false}))).toBe(1);
    expect(priority(row({av:0,editorial:0,structured:0,modality_specific:true}))).toBe(2);
    expect(priority(row({av:0,editorial:0,modality_specific:true}))).toBe(5);
  });
  it('uses exact type counts and excludes missing measurements from the denominator',()=>{
    const rows=[row({video_count:2}),row({video_count:0}),row({video_count:null}),row({measured:false,video_count:0})];
    expect(summarizeMaterialType(rows,'video')).toEqual({measured:2,covered:1,missing:1,unknown:2,associations:2});
    expect(rows.map(r=>matchesGap(r,'video'))).toEqual([false,true,false,false]);
  });
  it('does not interpret absent evidence as a negative or equate editorial proposals with academic validation',()=>{
    const known=row({outcomes:3,outcome_evidence:{official:0,teacher_validated:0,editorial_proposal:2,unclassified:1}});
    const unknown=row({outcomes:2});
    expect(summarizeOutcomeEvidence([known,unknown])).toEqual({total:5,measured:3,unknown:2,official:0,teacher_validated:0,editorial_proposal:2,unclassified:1});
    expect(matchesGap(known,'outcome_teacher')).toBe(true);
    expect(matchesGap(unknown,'outcome_teacher')).toBe(false);
    expect(matchesGap(known,'outcome_unclassified')).toBe(true);
  });
  it('keeps lexical candidates distinct from absent measurements',()=>{
    const known=row({outcomes:2,alignment:{method:'lexical_candidate_v1',matched:1,total:2,pairs:2,objectives:[]}});
    const unknown=row({outcomes:3});
    expect(summarizeAlignment([known,unknown])).toEqual({total:5,measured:2,matched:1,pairs:2,unknown:3,unitsWithCandidates:1,withoutCandidates:1});
    expect(matchesGap(known,'alignment_found')).toBe(true);
    expect(matchesGap(known,'alignment_missing')).toBe(true);
    expect(matchesGap(unknown,'alignment_missing')).toBe(false);
    expect(matchesGap(unknown,'alignment_unknown')).toBe(true);
  });
  it('parses a lightweight summary separately from required detail rows',()=>{
    const summary={method:'lexical_candidate_v1',matched:1,total:2,pairs:2};
    expect(alignmentSummarySchema.parse(summary)).toEqual(summary);
    expect(alignmentDetailSchema.safeParse(summary).success).toBe(false);
    expect(alignmentDetailSchema.safeParse({...summary,objectives:[]}).success).toBe(true);
    expect(knowledgeFactoryKeys.coverageUnit('a','1')).not.toEqual(knowledgeFactoryKeys.coverageUnit('b','1'));
    expect(knowledgeFactoryKeys.coverageUnit('a','1')).not.toEqual(knowledgeFactoryKeys.coverageUnit('a','2'));
  });
  it('distinguishes unverified resources, dated evidence and unknown health measurements',()=>{
    const known=row({resource_health:{total:3,checked:2,unchecked:1,positive:1,review:1,inconclusive:0,other:0,stale:2,latest_evidence:'2026-11-15T00:00:00Z'}});
    const empty=row({resource_health:{total:0,checked:0,unchecked:0,positive:0,review:0,inconclusive:0,other:0,stale:0,latest_evidence:null}});
    expect(summarizeResourceHealth([known,empty,row()])).toEqual({measured:2,unknown:1,attention:1,unchecked:1,stale:1});
    expect(matchesGap(known,'health_attention')).toBe(true);
    expect(matchesGap(known,'health_stale')).toBe(true);
    expect(matchesGap(empty,'health_unchecked')).toBe(false);
    expect(matchesGap(row(),'health_unchecked')).toBe(false);
    expect(matchesGap(row(),'health_unknown')).toBe(true);
  });
  it('does not divide by zero or mix identities',()=>{
    expect(summarizeCoverage([])).toMatchObject({total:0,measured:0,covered:0,empty:0});
    expect(knowledgeFactoryKeys.coverage('a')).not.toEqual(knowledgeFactoryKeys.coverage('b'));
  });
});

describe('resource maintenance',()=>{
 it('isolates scoped queue cache and rejects unsafe resource URLs',()=>{
  expect(knowledgeFactoryKeys.maintenance('a','c','i','all','all',0)).not.toEqual(knowledgeFactoryKeys.maintenance('b','c','i','all','all',0));
  expect(knowledgeFactoryKeys.maintenance('a','c','i','all','all',0)).not.toEqual(knowledgeFactoryKeys.maintenance('a','c','i','all','all',1));
  expect(safeMaintenanceUrl('javascript:alert(1)')).toBeNull();
  expect(safeMaintenanceUrl('https://user:pass@example.org/')).toBeNull();
  expect(safeMaintenanceUrl('https://example.org/')).toBe('https://example.org/');
  expect(maintenanceSchema.safeParse({contract:'kf_resource_maintenance.v1',total:0,rows:[]}).success).toBe(true);
 });
});

describe('oEmbed evidence',()=>{
 it('keeps outside scope, missing observation and positive observation distinct',()=>{
  const summary={total:10,in_scope:8,outside_scope:2,available:5,not_checked:2,unverified:1,unavailable_response:0,other:0,review_required:0,overdue:1};
  expect(oembedSummarySchema.parse(summary)).toEqual(summary);
  expect(oembedObservationSchema.parse({status:'outside_scope',observed_at:null,review_required:false}).status).toBe('outside_scope');
  expect(oembedObservationSchema.parse({status:'not_checked',observed_at:null,review_required:false}).status).toBe('not_checked');
  expect(oembedObservationSchema.safeParse({status:'playable',observed_at:null,review_required:false}).success).toBe(false);
 });
});

describe('oEmbed expansion readiness',()=>{
 it('retains corroborated identity and missing evidence separately',()=>{
  const r={outside_scope:821,registry_confirmed:812,uncorroborated:9,native_conflict:0,registry_conflict:0,youtube_candidates:187,tube_candidates:625};
  expect(youtubeReadinessSchema.parse(r)).toEqual(r);
  expect(youtubeAuditWorkerSchema.parse({active:true,window_hours:24,runs:48,succeeded:33,failed:15,other:0,latest_success:null}).failed).toBe(15);
  expect(youtubeAuditWorkerSchema.safeParse({active:true,window_hours:24,runs:-1,succeeded:0,failed:0,other:0,latest_success:null}).success).toBe(false);
 });
});

describe('audit backlog',()=>{
 it('separates first observations, changed identities and due rechecks',()=>{
  const b={total:1367,never_checked:402,identity_changed:0,due:2,oldest_due_at:'2026-11-30T22:48:01Z',observed_last_24h:170,observed_last_7d:965};
  expect(youtubeAuditBacklogSchema.parse(b)).toEqual(b);
  expect(youtubeAuditBacklogSchema.parse({...b,due:0,oldest_due_at:null}).oldest_due_at).toBeNull();
  expect(youtubeAuditBacklogSchema.safeParse({...b,never_checked:-1}).success).toBe(false);
 });
});

describe('external maintenance pilot',()=>{
 it('keeps reference review demands separate from YouTube failures and bounds the pilot',()=>{
  const r={subject_id:'18fba50a-0600-d92b-b665-2f0f02c28a16',title:'Reference',source_url:'https://example.org/',check_status:'requires_review',checked_at:'2026-12-03T09:00:00Z',affected_units:39,affected_courses:1,first_seen_at:'2026-12-03T10:00:00Z',last_seen_at:'2026-12-03T10:00:00Z',incident_key:'a'.repeat(64)};
  const p={scope:'external_reference_review_pilot_v1',open:1,inactive:0,rows:[r]};
  expect(externalMaintenancePilotSchema.parse(p)).toEqual(p);
  expect(externalMaintenancePilotSchema.safeParse({...p,rows:[{...r,check_status:'unavailable_response'}]}).success).toBe(false);
  expect(externalMaintenancePilotSchema.safeParse({...p,rows:Array(7).fill(r)}).success).toBe(false);
 });
});

it('accepts deterministic database UUIDs in maintenance rows while rejecting malformed identifiers',()=>{
 const r={id:'18fba50a-0600-d92b-b665-2f0f02c28a16',object_type:'external_resource',title:'Reference',source_url:'https://example.org/',checked_at:null,health_status:'unchecked',priority:1,unit_count:1,course_count:1,examples:[{unit_id:'2a83a7a2-0fab-d10c-8b81-bf60ea572c95',unit_title:'Arte',course_slug:'course',unit_code:'1'}]};
 expect(maintenanceSchema.safeParse({contract:'kf_resource_maintenance.v1',total:1,rows:[r]}).success).toBe(true);
 expect(maintenanceSchema.safeParse({contract:'kf_resource_maintenance.v1',total:1,rows:[{...r,id:'bad-id'}]}).success).toBe(false);
});

describe('external task observation',()=>{
 it('validates observed native task without treating absence as recovery',()=>{
  const task={task_id:178,stage_id:15,stage_name:'Triagem',active:true,recorded_at:'2026-12-03T12:04:01Z',remote_write_date:'2026-12-03 11:56:38'};
  expect(externalTaskObservationSchema.parse(task)).toEqual(task);
  expect(externalTaskObservationSchema.safeParse({...task,task_id:0}).success).toBe(false);
  expect(externalTaskObservationSchema.safeParse({...task,active:'true'}).success).toBe(false);
 });
});

it('drills into measured covered units and preserves unknown coverage',()=>{
 expect(matchesGap(row({materials:1}),'covered')).toBe(true);
 expect(matchesGap(row({materials:0}),'covered')).toBe(false);
 expect(matchesGap(row({materials:1,measured:false}),'covered')).toBe(false);
});
it('links maintenance examples to specific units and safely falls back to the course',()=>{
 expect(coverageUnitPath('course','unit')).toBe('/courses/course/units/unit');
 expect(coverageUnitPath('course',null)).toBe('/courses/course');
 expect(coverageUnitPath('course','a/b')).toBe('/courses/course/units/a%2Fb');
});

describe('advisory modality baselines',()=>{
  it('distinguishes choice slots, named school electives and ambiguous project titles',()=>{
    expect(coverageProfile(row({unit_title:'Opção a Escolher na Escola/Faculdade',modality_specific:true}))).toBe('choice');
    expect(coverageProfile(row({unit_title:'Opção VII UAlg/ISE',modality_specific:true}))).toBe('choice');
    expect(coverageProfile(row({unit_title:'Outra (definida anualmente pela UO)',modality_specific:true}))).toBe('choice');
    expect(coverageProfile(row({unit_title:'Francês — Iniciação — opção específica — 10.º ano',course_slug:'ensino-secundario-portugal',modality_specific:true}))).toBe('standard');
    expect(coverageProfile(row({unit_title:'Projeto de Investimento',modality_specific:true}))).toBe('review');
    expect(coverageProfile(row({unit_title:'Projeto (área CI)',modality_specific:true}))).toBe('practice');
  });
  it('does not require AV or editorial sequence for practice, but keeps structural targets',()=>{
    const internship=row({unit_title:'Estágio',modality_specific:true,av:0,editorial:0});
    expect(baselineState(internship)).toBe('met');
    expect(baselineMissing({...internship,structured:0,outcomes:0})).toEqual(['structured','outcomes']);
    expect(baselineState(row({av:0}))).toBe('below');
    expect(baselineState({...internship,measured:false})).toBe('unknown');
  });
  it('does not count unassessed choice slots, ambiguous modality or unknown measurements as failures or success',()=>{
    const rows=[row(),row({outcomes:0}),row({modality_specific:true,unit_title:'Opção I UAlg/ISE',materials:0}),row({modality_specific:true,unit_title:'Seminário'}),row({measured:false})];
    expect(summarizeBaselines(rows).states).toEqual({met:1,below:1,choice:1,review:1,unknown:1});
    expect(summarizeBaselines(rows).evaluated).toBe(2);
    expect(rows.map(r=>matchesGap(r,'baseline_below'))).toEqual([false,true,false,false,false]);
  });
});

describe('bounded catalogue modality review',()=>{
  it('uses the exact course, code and title only for measured flagged units',()=>{
    const r=row({course_slug:'engenharia-civil',unit_code:'14491100',unit_title:'Projeto de Estruturas Regulares',modality_specific:true});
    expect(reviewedModality(r)?.reason).toBe('engineering');
    expect(coverageProfile(r)).toBe('practice');
    expect(reviewedModality({...r,course_slug:'other'})).toBeUndefined();
    expect(reviewedModality({...r,unit_title:'Changed title'})).toBeUndefined();
    expect(reviewedModality({...r,measured:false})).toBeUndefined();
  });
  it('retains unresolved modalities without interpreting editorial material as official approval',()=>{
    const r=row({course_slug:'gestao',unit_code:'14181194',unit_title:'Projeto de Investimento',modality_specific:true});
    expect(reviewedModality(r)?.reason).toBe('investment');
    expect(baselineState(r)).toBe('review');
    expect(coverageProfile({...r,course_slug:'other'})).toBe('review');
  });
});

describe('choice-slot guidance',()=>{
  it('distinguishes existing guidance from material coverage and never marks a choice as a met baseline',()=>{
    const r=row({course_slug:'biologia',unit_code:'140064315',unit_title:'Opção a Escolher na Escola/Faculdade',modality_specific:true,materials:0});
    const lesti=row({course_slug:'lesti',unit_code:'19411037',unit_title:'Opção I UAlg/ISE',modality_specific:true,materials:1});
    expect(choiceGuidance(r)?.kind).toBe('faculty');
    expect(choiceGuidance(lesti)?.kind).toBe('lesti');
    expect(baselineState(r)).toBe('choice');
    expect(summarizeChoiceGuidance([r,lesti,row()])).toEqual({total:2,guided:2,withMaterials:1});
    expect(choiceGuidance({...r,unit_code:'other'})).toBeUndefined();
    expect(choiceGuidance({...r,unit_title:'Opção a Escolher Nova'})).toBeUndefined();
    expect(choiceGuidance({...r,measured:false})).toBeUndefined();
  });
});
