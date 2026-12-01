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
});
