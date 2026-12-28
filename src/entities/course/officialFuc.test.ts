import { describe, expect, it } from 'vitest';
import { readCurricularProgramme, readOfficialFuc } from './officialFuc';

const valid = {
  official_fuc_checked: true,
  official_fuc_verified_year: '2026/27',
  official_fuc_url: 'https://academico.ualg.pt/netpa/doc?_event=publicacaoFUC&anoLectivo=202627&codeDiscip=14561505',
  official_fuc_program_topics: ['Escalas de grandeza do plano', '. Ângulos de tomada de vista'],
  facodi_editorial_study_guide: { steps: [{ label: 'Aplicação', activity: 'Produz um exercício e documenta as decisões.' }] },
};
describe('readOfficialFuc', () => {
  it('reads validated programme topics and FACODI authored study steps', () => {
    const fuc = readOfficialFuc(valid);
    expect(fuc?.topics).toEqual(['Escalas de grandeza do plano', 'Ângulos de tomada de vista']);
    expect(fuc?.studySteps[0].label).toBe('Aplicação');
    expect(fuc?.url).toContain('codeDiscip=14561505');
  });
  it('rejects non-UAlg, old-year and unverified FUC pointers', () => {
    expect(readOfficialFuc({ ...valid, official_fuc_url: 'https://malicious.example/netpa/doc?anoLectivo=202627&codeDiscip=14561505' })).toBeNull();
    expect(readOfficialFuc({ ...valid, official_fuc_verified_year: '2025/26' })).toBeNull();
    expect(readOfficialFuc({ ...valid, official_fuc_checked: false })).toBeNull();
    expect(readOfficialFuc({ ...valid, official_fuc_program_topics: [] })).toBeNull();
    expect(readOfficialFuc({ ...valid }, '14561501')).toBeNull();
    expect(readOfficialFuc({ ...valid }, '14561505')).not.toBeNull();
    expect(readOfficialFuc(null)).toBeNull();
  });
});


describe('readCurricularProgramme', () => {
  const reference = {
    source_url: 'https://academico.ualg.pt/netpa/doc?anoLectivo=202526&codeDiscip=14561505',
    source_version: '2025/26', verification_scope: 'historical PDF',
    topics_are_editorial_summary: true, academic_endorsement: false,
    topics: ['Matrizes', ' Sistemas ', 'Matrizes', null, ''],
  };
  const read = (overrides = {}, code: string | null = '14561505') => readCurricularProgramme({
    curricular_programme_evidence: { ...reference, ...overrides },
  }, code);
  it('keeps the current verified guide ahead of older evidence', () => {
    expect(readCurricularProgramme({ ...valid, curricular_programme_evidence: reference }, '14561505')).toMatchObject({ year: '2026/27', reference: false });
  });
  it('shows historical evidence only as a reference, with ordered distinct topics', () => {
    expect(read()).toMatchObject({ year: '2025/26', reference: true, topics: ['Matrizes', 'Sistemas'], studySteps: [] });
    expect(read({ source_version: 'version not confirmed' })?.year).toBe('');
  });
  it('accepts same-code official USP pages and the documented UFES PPC PDFs', () => {
    expect(read({ source_url: 'https://uspdigital.usp.br/jupiterweb/obterDisciplina?sgldis=CRP0457', source_version: '2026-01-01' }, 'CRP0457')).toMatchObject({ reference: true, year: '2026-01-01' });
    expect(read({ source_url: 'https://biblioteconomia.ufes.br/sites/biblioteconomia.ufes.br/files/ppc.pdf#page=100', source_version: 'PPC 2016' }, 'BIB04995')).toMatchObject({ reference: true, year: 'PPC 2016' });
  });
  it('rejects missing codes, mismatched code, untrusted links and unclassified summaries', () => {
    expect(read({}, null)).toBeNull();
    expect(read({}, '14561501')).toBeNull();
    expect(read({ source_url: 'https://academico.ualg.pt.example/netpa/doc?codeDiscip=14561505&anoLectivo=202526' })).toBeNull();
    expect(read({ source_url: 'javascript:alert(1)' })).toBeNull();
    expect(read({ source_url: 'http://academico.ualg.pt/netpa/doc?codeDiscip=14561505&anoLectivo=202526' })).toBeNull();
    expect(read({ topics_are_editorial_summary: false })).toBeNull();
    expect(read({ academic_endorsement: true })).toBeNull();
    expect(read({ verification_scope: '' })).toBeNull();
    expect(read({ topics: [] })).toBeNull();
  });
});
