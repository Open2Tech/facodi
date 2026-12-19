import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { renderWithProviders } from '@/shared/test/renderWithProviders';
import i18n from '@/i18n/config';
import { SchoolEditorialReview } from './SchoolEditorialReview';
import { listSchoolReviewCourses, listSchoolReviewQueue, recordSchoolReview } from '@/entities/course/schoolEditorialReview.api';
vi.mock('@/entities/course/schoolEditorialReview.api',()=>({
 listSchoolReviewCourses:vi.fn(),listSchoolReviewQueue:vi.fn(),recordSchoolReview:vi.fn()
}));
const course = {id:'00000000-0000-4000-8000-000000000001',title:'Ensino Secundário — Portugal',slug:'ensino-secundario-portugal',code:'FACODI-ESCOLA-PT',status:'draft',published:false,metadata:{batch:'facodi_escola_pt_br_v1' as const,country:'PT' as const}};
const item = {course_id:course.id,module_id:'00000000-0000-4000-8000-000000000002',module_slug:'fixture',item_title:'Funções',school_years:[10],content_fingerprint:'a'.repeat(64),review_content:{title:'Funções',description:'Descrição',language:'pt',objectives:['Objetivo'],concept_note:'Teoria',activity_prompt:'Exercício',suggested_deliverable:'Entrega',self_review_criteria:'Critérios',worked_solution:'Resolução',formative_quiz:{version:1,questions:[{id:'q1',prompt:'2+2?',options:['3','4'],correct:1,explanation:'2+2=4'}]}},latest_editorial_decision:null,latest_editorial_note:null,last_reviewed_at:null};
beforeEach(async()=>{vi.clearAllMocks();await i18n.changeLanguage('pt');vi.mocked(listSchoolReviewCourses).mockResolvedValue([course]);vi.mocked(listSchoolReviewQueue).mockResolvedValue([item]);});
describe('SchoolEditorialReview',()=>{
 it('groups the exact launch pilot first without hiding other pending modules',async()=>{
   const pilot = {...item,module_id:'12345678-1234-f123-4123-123456789abc',module_slug:'facodi-escola-pratica-pt-10-matematica-a-funcoes'};
   vi.mocked(listSchoolReviewQueue).mockResolvedValue([item,pilot]);
   renderWithProviders(<SchoolEditorialReview userId="editor-a"/>);
   const selector = await screen.findByLabelText('Módulo');
   const groups = Array.from(selector.querySelectorAll('optgroup'));
   expect(groups.map(group=>group.label)).toEqual(['Piloto de lançamento — Matemática','Restantes módulos']);
   expect(groups[0].querySelector('option')?.value).toBe(pilot.module_id);
   expect(groups[1].querySelector('option')?.value).toBe(item.module_id);
   fireEvent.change(selector,{target:{value:pilot.module_id}});
   expect(screen.getByText('2+2?')).toBeInTheDocument();
 });

 it('opens the exact official source reference without recording a decision',async()=>{
   const url = 'https://aem.dge.mec.pt/tarefa.pdf#page=33';
   vi.mocked(listSchoolReviewQueue).mockResolvedValue([{...item,review_content:{...item.review_content,activity_prompt:`Fonte: ${url}`}}]);
   renderWithProviders(<SchoolEditorialReview userId="editor-a"/>);
   fireEvent.change(await screen.findByLabelText('Módulo'),{target:{value:item.module_id}});
   expect(screen.getByRole('link',{name:url})).toHaveAttribute('href',url);
   expect(screen.getByRole('button',{name:'Registar decisão'})).toBeDisabled();
   expect(recordSchoolReview).not.toHaveBeenCalled();
 });
 it('fails closed when the editorial RPC is not available',async()=>{
   vi.mocked(listSchoolReviewQueue).mockRejectedValue(new Error('RPC absent'));
   renderWithProviders(<SchoolEditorialReview userId="editor-a"/>);
   expect(await screen.findByRole('alert')).toHaveTextContent('Fila editorial indisponível');
   expect(screen.queryByRole('button',{name:'Registar decisão'})).not.toBeInTheDocument();
 });
 it('shows the exact review content and requires a reason and explicit confirmation',async()=>{
   vi.mocked(recordSchoolReview).mockResolvedValue('00000000-0000-4000-8000-000000000003');
   renderWithProviders(<SchoolEditorialReview userId="editor-a"/>);
   fireEvent.change(await screen.findByLabelText('Módulo'),{target:{value:item.module_id}});
   expect(screen.getByText('2+2?')).toBeInTheDocument();
   expect(screen.getByText('Resposta esperada: 4')).toBeInTheDocument();
   const save=screen.getByRole('button',{name:'Registar decisão'});
   expect(save).toBeDisabled();
   fireEvent.change(screen.getByLabelText('Justificação (8–2000 caracteres)'),{target:{value:'Exemplo de revisão sintética'}});
   expect(save).toBeDisabled();
   fireEvent.click(screen.getByRole('checkbox'));
   expect(save).toBeEnabled();
   fireEvent.click(save);
   await waitFor(()=>expect(recordSchoolReview).toHaveBeenCalledWith(item,'revision_required','Exemplo de revisão sintética'));
 });

 it.each([
   ['facodi-escola-pratica-pt-10-emr-dignidade-direitos',10],
   ['facodi-escola-pratica-pt-11-emr-etica-economia-pobreza',11],
   ['facodi-escola-pratica-pt-12-emr-ciencia-etica-ia',12],
 ] as const)('supports the exact open-activity module %s without inventing a quiz',async(module_slug,year)=>{
   const openItem={...item,module_slug,school_years:[year],review_content:{...item.review_content,formative_quiz:null}};
   vi.mocked(listSchoolReviewQueue).mockResolvedValue([openItem]);
   vi.mocked(recordSchoolReview).mockResolvedValue('00000000-0000-4000-8000-000000000003');
   renderWithProviders(<SchoolEditorialReview userId="editor-a"/>);
   fireEvent.change(await screen.findByLabelText('Módulo'),{target:{value:item.module_id}});
   expect(screen.getByRole('heading',{name:'Atividade aberta'})).toBeInTheDocument();
   expect(screen.queryByText('Questionário inválido: requer correção.')).not.toBeInTheDocument();
   const verified=screen.getByRole('radio',{name:'Verificado editorialmente'});
   expect(verified).toBeEnabled();
   fireEvent.click(verified);
   const save=screen.getByRole('button',{name:'Registar decisão'});
   fireEvent.change(screen.getByLabelText('Justificação (8–2000 caracteres)'),{target:{value:'Revisão sintética dos critérios'}});
   expect(save).toBeDisabled();
   fireEvent.click(screen.getByRole('checkbox'));
   expect(save).toBeEnabled();
   fireEvent.click(save);
   await waitFor(()=>expect(recordSchoolReview).toHaveBeenCalledWith(openItem,'editorial_verified','Revisão sintética dos critérios'));
 });
 it.each([
   ['unrelated',10,null,'Resolução'],
   ['facodi-escola-pratica-pt-10-emr-dignidade-direitos',11,null,'Resolução'],
   ['facodi-escola-pratica-pt-10-emr-dignidade-direitos',10,{questions:[]},'Resolução'],
   ['facodi-escola-pratica-pt-10-emr-dignidade-direitos',10,null,'  '],
 ] as const)('keeps invalid assessments blocked: %s (%s)',async(module_slug,year,formative_quiz,worked_solution)=>{
   vi.mocked(listSchoolReviewQueue).mockResolvedValue([{...item,module_slug,school_years:[year],review_content:{...item.review_content,formative_quiz,worked_solution}}]);
   renderWithProviders(<SchoolEditorialReview userId="editor-a"/>);
   fireEvent.change(await screen.findByLabelText('Módulo'),{target:{value:item.module_id}});
   expect(screen.getByText('Questionário inválido: requer correção.')).toBeInTheDocument();
   expect(screen.getByRole('radio',{name:'Verificado editorialmente'})).toBeDisabled();
   expect(recordSchoolReview).not.toHaveBeenCalled();
 });
});

it('rejects duplicate form submissions while a decision is being recorded', async()=>{
 let finish!: (value:string)=>void;
 vi.mocked(recordSchoolReview).mockImplementation(()=>new Promise<string>(resolve=>{finish=resolve;}));
 renderWithProviders(<SchoolEditorialReview userId="editor-a"/>);
 fireEvent.change(await screen.findByLabelText('Módulo'),{target:{value:item.module_id}});
 fireEvent.change(screen.getByLabelText('Justificação (8–2000 caracteres)'),{target:{value:'Exemplo de revisão sintética'}});
 fireEvent.click(screen.getByRole('checkbox'));
 const save=screen.getByRole('button',{name:'Registar decisão'});
 const form=save.closest('form')!;
 fireEvent.submit(form); fireEvent.submit(form);
 await waitFor(()=>expect(recordSchoolReview).toHaveBeenCalledTimes(1));
 expect(form).toHaveAttribute('aria-busy','true');
 expect(screen.getByLabelText('Módulo')).toBeDisabled();
 finish('00000000-0000-4000-8000-000000000003');
 await waitFor(()=>expect(form).toHaveAttribute('aria-busy','false'));
 expect(screen.getByLabelText('Módulo')).toBeEnabled();
});

const caseEvidence = {
 source_id:'00000000-0000-4000-8000-000000000004',
 source_title:'Relatório institucional sintético',source_url:'https://example.invalid/report',
 citation:'Instituição (2026). Relatório sintético.',rights_note:'Apenas referência externa.',
 license:null,license_verified:false,locator:'Secção 1',
 curriculum_summary:['Complemento curricular não homologado.'],units:[{slug:'unit-10',year:10}],
 rubric:[['Método',25,'Descritor A'],['Dados',25,'Descritor B'],['Análise',25,'Descritor C'],['Fontes',25,'Descritor D']] as [string,number,string][],
};
it('previews source-first evidence and allows an open activity without a fabricated quiz',async()=>{
 const sourceItem={...item,module_slug:'facodi-escola-caso-atividade-fixture',review_content:{...item.review_content,formative_quiz:null,source_first_case:caseEvidence}};
 vi.mocked(listSchoolReviewQueue).mockResolvedValue([sourceItem]);
 vi.mocked(recordSchoolReview).mockResolvedValue('00000000-0000-4000-8000-000000000003');
 renderWithProviders(<SchoolEditorialReview userId="editor-a"/>);
 fireEvent.change(await screen.findByLabelText('Módulo'),{target:{value:item.module_id}});
 expect(screen.getByText('Relatório institucional sintético')).toBeInTheDocument();
 expect(screen.getByText('Apenas referência externa.')).toBeInTheDocument();
 expect(screen.getByText('Licença não confirmada')).toBeInTheDocument();
 expect(screen.getByText('Método — 25%')).toBeInTheDocument();
 expect(screen.getByRole('heading',{name:'Atividade aberta'})).toBeInTheDocument();
 const verified=screen.getByRole('radio',{name:'Verificado editorialmente'});
 expect(verified).toBeEnabled();
 fireEvent.click(verified);
 fireEvent.change(screen.getByLabelText('Justificação (8–2000 caracteres)'),{target:{value:'Revisão sintética das fontes e critérios'}});
 fireEvent.click(screen.getByRole('checkbox'));
 fireEvent.click(screen.getByRole('button',{name:'Registar decisão'}));
 await waitFor(()=>expect(recordSchoolReview).toHaveBeenCalledWith(sourceItem,'editorial_verified','Revisão sintética das fontes e critérios'));
});
it('does not accept an invalid weighted source-first rubric',async()=>{
 const sourceItem={...item,module_slug:'facodi-escola-caso-atividade-fixture',review_content:{...item.review_content,formative_quiz:null,source_first_case:{...caseEvidence,rubric:caseEvidence.rubric.slice(0,3)}}};
 vi.mocked(listSchoolReviewQueue).mockResolvedValue([sourceItem]);
 renderWithProviders(<SchoolEditorialReview userId="editor-a"/>);
 fireEvent.change(await screen.findByLabelText('Módulo'),{target:{value:item.module_id}});
 expect(screen.getByRole('radio',{name:'Verificado editorialmente'})).toBeDisabled();
});
