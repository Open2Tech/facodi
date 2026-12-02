import { describe, expect, it } from 'vitest';
import { matchesGap, priority, summarizeCoverage, type CoverageUnit } from './educationalCoverage';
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
  it('does not divide by zero or mix identities',()=>{
    expect(summarizeCoverage([])).toMatchObject({total:0,measured:0,covered:0,empty:0});
    expect(knowledgeFactoryKeys.coverage('a')).not.toEqual(knowledgeFactoryKeys.coverage('b'));
  });
});
