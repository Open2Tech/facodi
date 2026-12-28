import { renderWithProviders } from '@/shared/test/renderWithProviders';
import { screen, fireEvent, waitFor } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { describe, expect, it, vi } from 'vitest';
import i18n from '@/i18n/config';
import { getEnv } from '@/shared/config/env';
import { server } from '@/shared/test/mswServer';
import { parseCurricularReviewQueue } from '@/entities/course/curricularEditorialReview.api';
import { CurricularEditorialReview } from './CurricularEditorialReview';

vi.mock('@/features/courses/queries/useCourses', () => ({
  usePublicCourses: () => ({ isSuccess: true, data: [{ id: '00000000-0000-4000-8000-000000000001', title: 'Curso técnico', code: 'TEC' }] }),
}));
const rest = `${getEnv().VITE_SUPABASE_URL}/rest/v1`;
const courseId = '00000000-0000-4000-8000-000000000001';
const unit = { id: '00000000-0000-4000-8000-000000000002', course_id: courseId, learning_object_id: '00000000-0000-4000-8000-000000000003', title: 'Programação', code: 'P1', plan_url: null, source_url: null };
const module = { id: '00000000-0000-4000-8000-000000000004', title: 'Exercício de funções', slug: 'fixture', description: 'Exemplo prático', objectives: ['Testar uma função'], source_url: null, metadata: { activity_prompt: 'Implemente e teste a função.', self_review_criteria: 'Cubra dois limites.' } };
const relation = { id: '00000000-0000-4000-8000-000000000005', parent_object_id: unit.learning_object_id, child_object_id: module.id, metadata: { mapping_basis: 'Matriz curricular', official_fuc_url: 'https://example.edu/programme.pdf' } };
const item = {
  course_id: courseId, unit_id: unit.id, unit_title: unit.title, relation_id: relation.id,
  module_id: module.id, module_slug: module.slug, item_title: module.title, module_position: 1,
  issue_key: 'curricular-v1:relation:' + relation.id, content_fingerprint: 'a'.repeat(64),
  review_content: { course: { id: courseId, title: 'Curso técnico', code: 'TEC', plan_url: 'https://example.edu/ppc.pdf', source_url: null }, unit, relation, module, direct_sources: [] },
  reviewer_eligible: true, latest_editorial_decision: null, latest_editorial_note: null, last_reviewed_at: null, review_is_current: false,
};
describe('curricular editorial review', () => {
  it('rejects cross-course, duplicate or inconsistent association snapshots', () => {
    expect(parseCurricularReviewQueue([item], courseId)).toHaveLength(1);
    expect(() => parseCurricularReviewQueue([item], unit.id)).toThrow();
    expect(() => parseCurricularReviewQueue([item, item], courseId)).toThrow();
    expect(() => parseCurricularReviewQueue([{...item, review_content:{...item.review_content, relation:{...relation, child_object_id:unit.id}}}], courseId)).toThrow();
  });
  async function selectCandidate() {
    fireEvent.change(await screen.findByLabelText('Curso'), { target: { value: courseId } });
    fireEvent.change(await screen.findByLabelText('Associação curricular'), { target: { value: relation.id } });
  }
  it('requires explicit independent confirmation and sends the exact version and relation', async () => {
    await i18n.changeLanguage('pt');
    let body: unknown;
    server.use(
      http.post(`${rest}/rpc/list_editor_curricular_review_queue_v1`, () => HttpResponse.json([item])),
      http.post(`${rest}/rpc/record_editor_curricular_review_v1`, async ({request}) => {
        body = await request.json();
        return HttpResponse.json('00000000-0000-4000-8000-000000000006');
      }),
    );
    renderWithProviders(<CurricularEditorialReview userId="editor-a"/>);
    await selectCandidate();
    expect(screen.getByText('Implemente e teste a função.')).toBeInTheDocument();
    expect(screen.getByRole('link',{name:'https://example.edu/ppc.pdf'})).toHaveAttribute('href','https://example.edu/ppc.pdf');
    expect(screen.getByRole('link',{name:'https://example.edu/programme.pdf'})).toHaveAttribute('href','https://example.edu/programme.pdf');
    const save = screen.getByRole('button',{name:'Registar decisão'});
    expect(save).toBeDisabled();
    fireEvent.change(screen.getByLabelText('Justificação (8–2000 caracteres)'),{target:{value:'Exemplo sintético de revisão'}});
    expect(save).toBeDisabled();
    fireEvent.click(screen.getByRole('checkbox'));
    expect(save).toBeEnabled();
    fireEvent.change(screen.getByLabelText('Justificação (8–2000 caracteres)'),{target:{value:'Exemplo sintético de revisão atualizado'}});
    expect(save).toBeDisabled();
    fireEvent.click(screen.getByRole('checkbox'));
    expect(save).toBeEnabled();
    fireEvent.click(save);
    await waitFor(()=>expect(body).toEqual({p_course_id:courseId,p_relation_id:relation.id,p_expected_fingerprint:item.content_fingerprint,p_decision:'revision_required',p_review_note:'Exemplo sintético de revisão atualizado'}));
  });
  it('does not allow a recorded author to submit a review', async () => {
    await i18n.changeLanguage('pt');
    server.use(http.post(`${rest}/rpc/list_editor_curricular_review_queue_v1`, () => HttpResponse.json([{...item,reviewer_eligible:false}])));
    renderWithProviders(<CurricularEditorialReview userId="editor-a"/>);
    await selectCandidate();
    expect(screen.getByRole('alert')).toHaveTextContent(i18n.t('curricularReview.ineligible'));
    expect(screen.getByRole('button',{name:'Registar decisão'})).toBeDisabled();
  });
  it('fails closed if the queue cannot be fetched', async () => {
    await i18n.changeLanguage('pt');
    server.use(http.post(`${rest}/rpc/list_editor_curricular_review_queue_v1`, () => HttpResponse.json({message:'Unavailable'}, {status:403})));
    renderWithProviders(<CurricularEditorialReview userId="editor-a"/>);
    fireEvent.change(await screen.findByLabelText('Curso'), {target:{value:courseId}});
    expect(await screen.findByRole('alert')).toHaveTextContent(i18n.t('schoolReview.unavailable'));
    expect(screen.queryByRole('button',{name:'Registar decisão'})).not.toBeInTheDocument();
  });
});
