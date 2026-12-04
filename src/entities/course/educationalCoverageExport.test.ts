import { describe, expect, it } from 'vitest';
import { type CoverageUnit } from './educationalCoverage';
import { buildCoverageCsv, coverageCsvCell, coverageCsvColumns } from './educationalCoverageExport';

const row = (changes: Partial<CoverageUnit> = {}): CoverageUnit => ({
  unit_id:'1',unit_slug:'unit',unit_title:'Unidade',unit_code:'1',course_slug:'course',course_title:'Course',institution:'School',degree_type:'degree',language:'pt',
  materials:2,av:1,editorial:1,structured:1,outcomes:1,modality_specific:false,measured:true,...changes,
});
describe('coverage CSV export',()=>{
  it('neutralizes spreadsheet formulas and preserves commas, accents, quotes and line breaks',()=>{
    for(const text of ['=SUM(A1:A2)',' +1','-1','@formula','\tvalue','\rvalue','\nvalue','＝1','\u0000=1','\u001f@x','\u007f+1','\u00a0－1']) expect(coverageCsvCell(text)).toBe("\"'"+text+'"');
    expect(coverageCsvCell('Ação, "B"\nC')).toBe('"Ação, ""B""\nC"');
    expect(coverageCsvCell(-2)).toBe('"-2"');
  });
  it('exports every supplied row, provenance and blank unknown measurements, not fake zeros',()=>{
    const csv=buildCoverageCsv([row(),row({unit_id:'2',measured:false,materials:0,av:0,editorial:0,structured:0,outcomes:0})],'2026-12-03T18:00:00Z','all');
    const lines=csv.slice(1).trimEnd().split('\r\n');
    const cells=lines.map(line=>line.split(',').map(s=>s.slice(1,-1)));
    expect(csv.charCodeAt(0)).toBe(0xfeff);
    expect(cells).toHaveLength(3);
    expect(cells[0]).toEqual([...coverageCsvColumns]);
    expect(cells.every(line=>line.length===coverageCsvColumns.length)).toBe(true);
    const get=(i:number,key:string)=>cells[i][cells[0].indexOf(key)];
    expect(get(1,'snapshot_at_utc')).toBe('2026-12-03T18:00:00Z');
    expect(get(1,'materials')).toBe('2');
    expect(get(2,'measured')).toBe('false');
    expect(get(2,'materials')).toBe('');
    expect(get(2,'video_count')).toBe('');
    expect(get(2,'outcomes')).toBe('0');
    expect(get(2,'advisory_baseline_state')).toBe('unknown');
    expect(get(1,'alignment_matched')).toBe('');
  });
});
